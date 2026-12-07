from contextlib import contextmanager
from datetime import date, time, timedelta
import hashlib
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from backend_cri_ere.api.public import reservation as reservation_api
from backend_cri_ere.api.private import visiteur as visitor_api
from backend_cri_ere.models.courseModel import Parcours
from backend_cri_ere.models.guideModel import Guide
from backend_cri_ere.models.timeSlotModel import CreneauHoraire
from backend_cri_ere.models.visitModel import Visite
from backend_cri_ere.models.visiteAccessModel import VisiteAcces
from backend_cri_ere.models.visitorModel import Visiteur
from backend_cri_ere.services import visitor_photo
from backend_cri_ere.services.auth import get_current_user


@pytest.fixture
def api_client(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)

    @contextmanager
    def test_db_session():
        with Session(engine) as session:
            try:
                yield session
                session.commit()
            except Exception:
                session.rollback()
                raise

    emails = []
    monkeypatch.setattr(reservation_api, "db_session", test_db_session)
    monkeypatch.setattr(visitor_api, "db_session", test_db_session)
    monkeypatch.setattr(
        reservation_api.resend.Emails,
        "send",
        lambda **kwargs: emails.append(kwargs["params"]) or {"id": "test"},
    )
    app = FastAPI()
    app.include_router(reservation_api.router)
    app.include_router(visitor_api.router)
    app.dependency_overrides[get_current_user] = lambda: object()
    with TestClient(app) as client:
        yield client, engine, emails
    engine.dispose()


def seed_visit(engine, *, token: str, visit_date: date, resources=None):
    suffix = hashlib.sha256(token.encode()).hexdigest()[:10]
    with Session(engine) as session:
        if resources is None:
            course = Parcours(nom="Visite test")
            guide = Guide(nom="Guide test", telephone=f"+237{suffix}")
            slot = CreneauHoraire(heure_debut=time(10), heure_fin=time(12))
            session.add_all([course, guide, slot])
            session.flush()
            resources = (course.id_parcours, guide.id_guide, slot.id_creneau)
        visitor = Visiteur(
            nom="Visiteur",
            prenom="Test",
            email=f"visitor-{suffix}@example.com",
            telephone=f"+238{suffix}",
        )
        session.add(visitor)
        session.flush()
        visit = Visite(
            date_visite=visit_date,
            nombre_personnes=2,
            id_visiteur=visitor.id_visiteur,
            id_parcours=resources[0],
            id_guide=resources[1],
            id_creneau=resources[2],
        )
        session.add(visit)
        session.flush()
        session.add(
            VisiteAcces(
                id_visite=visit.id_visite,
                token_hash=hashlib.sha256(token.encode()).hexdigest(),
            )
        )
        session.commit()
        return visit.id_visite, resources


def test_visit_management_requires_token_and_enforces_availability(api_client):
    client, engine, _ = api_client
    visit_date = date.today() + timedelta(days=10)
    token = "visitor-management-token-" + "x" * 24
    _, resources = seed_visit(engine, token=token, visit_date=visit_date)
    seed_visit(
        engine,
        token="another-visitor-token-" + "y" * 24,
        visit_date=visit_date + timedelta(days=1),
        resources=resources,
    )
    headers = {"Authorization": f"Bearer {token}"}

    assert client.get("/api/reservation/management").status_code == 401
    assert client.get(
        "/api/reservation/management",
        headers={"Authorization": f"Bearer {'z' * 40}"},
    ).status_code == 404

    response = client.get("/api/reservation/management", headers=headers)
    assert response.status_code == 200
    assert response.json()["visiteur"]["nom"] == "Visiteur"

    conflict = client.patch(
        "/api/reservation/management",
        headers=headers,
        json={"date_visite": str(visit_date + timedelta(days=1))},
    )
    assert conflict.status_code == 409

    updated = client.patch(
        "/api/reservation/management",
        headers=headers,
        json={"nombre_personnes": 4},
    )
    assert updated.status_code == 200
    assert updated.json()["nombre_personnes"] == 4
    cancelled = client.delete("/api/reservation/management", headers=headers)
    assert cancelled.status_code == 200
    assert client.get("/api/reservation/management", headers=headers).status_code == 404


def test_reservation_returns_only_a_hash_backed_management_token(api_client):
    client, engine, emails = api_client
    with Session(engine) as session:
        course = Parcours(nom="Visite découverte")
        guide = Guide(nom="Guide test", telephone="+237600000001")
        slot = CreneauHoraire(heure_debut=time(10), heure_fin=time(12))
        session.add_all([course, guide, slot])
        session.commit()
        ids = (course.id_parcours, guide.id_guide, slot.id_creneau)

    response = client.post(
        "/api/reservation/",
        json={
            "visiteur": {
                "nom": "Visiteur",
                "prenom": "Test",
                "email": "visitor@example.com",
                "telephone": "+237600000002",
            },
            "visite": {
                "date_visite": str(date.today() + timedelta(days=5)),
                "nombre_personnes": 2,
                "id_parcours": ids[0],
                "id_guide": ids[1],
                "id_creneau": ids[2],
            },
        },
    )
    assert response.status_code == 201
    result = response.json()
    token = result["management_token"]
    assert token in emails[0]["text"]
    assert client.get(
        "/api/reservation/management",
        headers={"Authorization": f"Bearer {token}"},
    ).status_code == 200

    with Session(engine) as session:
        access = session.get(VisiteAcces, result["id_visite"])
        assert access is not None
        assert access.token_hash == hashlib.sha256(token.encode()).hexdigest()
        assert access.token_hash != token


def test_visitor_photo_upload_persists_public_url_and_enforces_size(
    api_client, monkeypatch
):
    client, engine, _ = api_client
    token = "visitor-photo-management-token-" + "x" * 24
    visit_id, _ = seed_visit(
        engine,
        token=token,
        visit_date=date.today() + timedelta(days=5),
    )
    uploaded = []
    monkeypatch.setattr(
        visitor_photo,
        "s3_client",
        SimpleNamespace(put_object=lambda **kwargs: uploaded.append(kwargs)),
    )
    monkeypatch.setattr(reservation_api.settings, "STORAGE_BUCKET_NAME", "public-photos")
    monkeypatch.setattr(
        reservation_api.settings,
        "STORAGE_BUCKET_URL",
        "https://objects.example.com",
    )
    with Session(engine) as session:
        visitor_id = session.get(Visite, visit_id).id_visiteur
    response = client.post(
        f"/api/visiteurs/{visitor_id}/photo",
        files={"photo": ("portrait.png", b"\x89PNG\r\n\x1a\nimage", "image/png")},
    )
    assert response.status_code == 200
    photo_url = response.json()["photo"]
    assert photo_url.startswith("https://objects.example.com/public-photos/visiteurs/")
    assert uploaded[0]["ContentType"] == "image/png"
    assert uploaded[0]["Bucket"] == "public-photos"

    with Session(engine) as session:
        visitor = session.get(Visiteur, session.get(Visite, visit_id).id_visiteur)
        assert visitor.photo == photo_url

    oversized = client.post(
        f"/api/visiteurs/{visitor_id}/photo",
        files={
            "photo": (
                "portrait.png",
                b"\x89PNG\r\n\x1a\n" + b"x" * (5 * 1024 * 1024),
                "image/png",
            )
        },
    )
    assert oversized.status_code == 413
