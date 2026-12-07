from datetime import date
import hashlib
from html import escape
import secrets
from typing import Any
from urllib.parse import quote

from backend_cri_ere.core.config import Settings, settings
from backend_cri_ere.crud.database import db_session
from backend_cri_ere.models.courseModel import Parcours
from backend_cri_ere.models.guideModel import Guide
from backend_cri_ere.models.timeSlotModel import CreneauHoraire
from backend_cri_ere.models.visitModel import StatutVisite, Visite
from backend_cri_ere.models.visiteAccessModel import VisiteAcces
from backend_cri_ere.models.visitorModel import Visiteur
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import resend
from sqlalchemy import or_, not_
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select
from backend_cri_ere.schemas.reservation import (
    PublicReservationInput,
    PublicVisitUpdate,
)
from backend_cri_ere.services.visitor_photo import (
    MAX_VISITOR_PHOTO_SIZE,
    UnsupportedVisitorPhotoError,
    VisitorPhotoStorageError,
    store_visitor_photo,
)

router = APIRouter(prefix="/api/reservation", tags=["reservation"])
visitor_access_bearer = HTTPBearer(auto_error=False)

core_setting = Settings()

resend.api_key = core_setting.RESEND_API_KEY

def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _management_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(visitor_access_bearer),
) -> str:
    if credentials is None or not 30 <= len(credentials.credentials) <= 128:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Un lien d’accès valide est nécessaire.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return credentials.credentials


def _get_managed_visit(session: Session, token: str) -> Visite:
    visit = session.exec(
        select(Visite)
        .join(VisiteAcces, VisiteAcces.id_visite == Visite.id_visite)
        .where(VisiteAcces.token_hash == _token_digest(token))
    ).first()
    if visit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Le lien de gestion est invalide ou a été révoqué.",
        )
    return visit


def _public_visit_data(visit: Visite) -> dict[str, Any]:
    return {
        "id_visite": visit.id_visite,
        "date_visite": visit.date_visite,
        "statut": visit.statut,
        "nombre_personnes": visit.nombre_personnes,
        "parcours": {
            "id_parcours": visit.id_parcours,
            "nom": visit.parcours.nom,
        },
        "creneau": {
            "id_creneau": visit.id_creneau,
            "heure_debut": visit.creneau.heure_debut,
            "heure_fin": visit.creneau.heure_fin,
        },
        "guide": {
            "id_guide": visit.id_guide,
            "nom": visit.guide.nom,
            "prenom": visit.guide.prenom,
        },
        "visiteur": {
            "nom": visit.visiteur.nom,
            "prenom": visit.visiteur.prenom,
            "photo": visit.visiteur.photo,
        },
    }


def _ensure_visit_is_manageable(visit: Visite) -> None:
    if visit.statut != StatutVisite.EN_ATTENTE:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette visite ne peut plus être modifiée ou annulée.",
        )


def _validate_visit_schedule(
    session: Session,
    visit: Visite,
    update: PublicVisitUpdate,
) -> None:
    schedule_date = update.date_visite or visit.date_visite
    slot_id = update.id_creneau or visit.id_creneau
    guide_id = update.id_guide or visit.id_guide
    course_id = update.id_parcours or visit.id_parcours

    if schedule_date < date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La date de visite ne peut pas être dans le passé.",
        )
    if session.get(CreneauHoraire, slot_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Le créneau sélectionné est introuvable.",
        )
    if session.get(Guide, guide_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Le guide sélectionné est introuvable.",
        )
    if session.get(Parcours, course_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Le parcours sélectionné est introuvable.",
        )

    conflicts = session.exec(
        select(Visite).where(
            Visite.id_visite != visit.id_visite,
            Visite.date_visite == schedule_date,
            Visite.statut == StatutVisite.EN_ATTENTE,
            or_(Visite.id_creneau == slot_id, Visite.id_guide == guide_id),
        )
    ).first()
    if conflicts is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Le créneau ou le guide n’est plus disponible à cette date.",
        )




@router.get("/options")
def get_reservation_options(reservationDate: str) -> dict[str, list[dict[str, Any]]]:
    """Retourne les parcours, créneaux et guides disponibles pour le formulaire public."""
    dte = date.fromisoformat(reservationDate)
    with db_session() as session:
        parcours = session.exec(select(Parcours).order_by(Parcours.id_parcours)).all()
        # récupérer les créneaux libres
        creneaux = (
            session.exec(
                select(CreneauHoraire).where(
                    not_(
                        CreneauHoraire.id_creneau.in_(
                            select(Visite.id_creneau).where(
                                Visite.statut == StatutVisite.EN_ATTENTE,
                                Visite.date_visite == dte,
                            )
                        )
                    )
                ).order_by(CreneauHoraire.heure_debut)
                            
            ).all()
            
        )

        guides = (
            session.exec(
                select(Guide).where(
                    not_(
                        Guide.id_guide.in_(
                            select(Visite.id_guide).where(
                                Visite.statut == StatutVisite.EN_ATTENTE,
                                Visite.date_visite == dte,
                            )
                        )
                    )
                ).order_by(Guide.id_guide)
            )
            .all()
        )

        return {
            "parcours": [
                {
                    "id_parcours": item.id_parcours,
                    "nom": item.nom,
                    "description": item.description,
                }
                for item in parcours
            ],
            "creneaux": [
                {
                    "id_creneau": item.id_creneau,
                    "heure_debut": item.heure_debut,
                    "heure_fin": item.heure_fin,
                }
                for item in creneaux
            ],
            "guides": [
                {
                    "id_guide": item.id_guide,
                    "nom": item.nom,
                    "prenom": item.prenom,
                    "telephone": item.telephone,
                }
                for item in guides
            ],
        }



@router.post("/", status_code=status.HTTP_201_CREATED)
def create_public_reservation(
    reservation: PublicReservationInput,
) -> dict[str, Any]:
    """Crée une réservation et réutilise la fiche d'un visiteur déjà connu."""
    if reservation.visite.date_visite < date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La date de visite ne peut pas être dans le passé.",
        )

    visiteur_id = 0
    email = reservation.visiteur.email
    telephone = reservation.visiteur.telephone.strip()
    request_data = reservation.visite

    try:
        with db_session() as session:
            parcours = session.get(Parcours, request_data.id_parcours)
            creneau = session.get(CreneauHoraire, request_data.id_creneau)
            guide = session.get(Guide, request_data.id_guide)
            if parcours is None or creneau is None or guide is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Le parcours, le créneau ou le guide sélectionné est introuvable.",
                )

            existing_visitor = session.exec(
                select(Visiteur).where(
                    or_(
                        Visiteur.email.ilike(email),
                        Visiteur.telephone == telephone,
                    )
                )
            ).first()
        
            if existing_visitor:
                visiteur_id = existing_visitor.id_visiteur
                existing_visitor.email = email
                existing_visitor.telephone = telephone
                existing_visitor.nom = reservation.visiteur.nom
                existing_visitor.prenom = reservation.visiteur.prenom
            else:
                visiteur = Visiteur(
                    nom=reservation.visiteur.nom,
                    prenom=reservation.visiteur.prenom,
                    email=email,
                    telephone=telephone,
                )
                session.add(visiteur)
                session.flush()
                visiteur_id = visiteur.id_visiteur

            visite = Visite(
                date_visite=request_data.date_visite,
                nombre_personnes=request_data.nombre_personnes,
                id_visiteur=visiteur_id,
                id_parcours=request_data.id_parcours,
                id_creneau=request_data.id_creneau,
                id_guide=request_data.id_guide,
            )
            session.add(visite)
            session.flush()
            management_token = secrets.token_urlsafe(32)
            session.add(
                VisiteAcces(
                    id_visite=visite.id_visite,
                    token_hash=_token_digest(management_token),
                )
            )

            greeting_name = reservation.visiteur.prenom or reservation.visiteur.nom
            visitor_name = escape(greeting_name)
            course_name = escape(parcours.nom)
            guide_name = escape(
                f"{guide.prenom} {guide.nom}" if guide.prenom else guide.nom
            )
            visit_date = visite.date_visite.strftime("%d/%m/%Y")
            start_time = creneau.heure_debut.strftime("%H:%M")
            end_time = creneau.heure_fin.strftime("%H:%M")
            management_url = (
                f"{settings.FRONTEND_BASE_URL.rstrip('/')}/visite"
                f"?token={quote(management_token, safe='')}"
            )
            people_label = (
                "personne" if visite.nombre_personnes == 1 else "personnes"
            )
            text_body = (
                f"Bonjour {greeting_name},\n\n"
                "Votre demande de réservation au CRI-ERE a bien été enregistrée.\n\n"
                f"Date : {visit_date}\n"
                f"Horaire : {start_time} – {end_time}\n"
                f"Visite : {parcours.nom}\n"
                f"Nombre de visiteurs : {visite.nombre_personnes} {people_label}\n"
                f"Guide : {guide.prenom + ' ' if guide.prenom else ''}{guide.nom}\n\n"
                f"Gérer votre visite : {management_url}\n\n"
                "Nous vous remercions pour votre intérêt et vous souhaitons une "
                "agréable visite.\n\n"
                "L’équipe du CRI-ERE"
            )
            html_body = (
                f"<p>Bonjour {visitor_name},</p>"
                "<p>Votre demande de réservation au CRI-ERE a bien été enregistrée.</p>"
                "<p><strong>Récapitulatif de votre visite</strong></p>"
                "<ul>"
                f"<li><strong>Date :</strong> {visit_date}</li>"
                f"<li><strong>Horaire :</strong> {start_time} – {end_time}</li>"
                f"<li><strong>Visite :</strong> {course_name}</li>"
                f"<li><strong>Nombre de visiteurs :</strong> "
                f"{visite.nombre_personnes} {people_label}</li>"
                f"<li><strong>Guide :</strong> {guide_name}</li>"
                "</ul>"
                f'<p><a href="{escape(management_url, quote=True)}">'
                "Consulter ou gérer votre visite</a></p>"
                "<p>Nous vous remercions pour votre intérêt et vous souhaitons une "
                "agréable visite.</p>"
                "<p>L’équipe du CRI-ERE</p>"
            )
            params: resend.Emails.SendParams = {
                "from": "CRI-ERE <admin@criere.aclclouds.online>",
                "to": [email],
                "subject": "Confirmation de votre demande de visite au CRI-ERE",
                "text": text_body,
                "html": html_body,
            }
            try:
                email: resend.Emails.SendResponse = resend.Emails.send(params=params)
                print(email)
            except Exception as e:
                print(f"Erreur lors de l'envoi de l'email : {e}")

            return {
                "id_visite": visite.id_visite,
                "date_visite": visite.date_visite,
                "statut": visite.statut,
                "nombre_personnes": visite.nombre_personnes,
                "id_visiteur": visite.id_visiteur,
                "id_parcours": visite.id_parcours,
                "id_creneau": visite.id_creneau,
                "id_guide": visite.id_guide,
                "management_token": management_token,
                "visiteur": {
                    "id_visiteur": visiteur_id,
                    "nom": reservation.visiteur.nom,
                    "prenom": reservation.visiteur.prenom,
                    "email": email,
                    "telephone": telephone,
                },
            }
    except IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ces coordonnées sont déjà associées à un autre visiteur.",
        ) from error


@router.get("/management")
def get_managed_visit(
    token: str = Depends(_management_token),
) -> dict[str, Any]:
    with db_session() as session:
        visit = _get_managed_visit(session, token)
        return _public_visit_data(visit)


@router.patch("/management")
def update_managed_visit(
    update: PublicVisitUpdate,
    token: str = Depends(_management_token),
) -> dict[str, Any]:
    changes = update.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Aucune modification n’a été fournie.",
        )
    with db_session() as session:
        visit = _get_managed_visit(session, token)
        _ensure_visit_is_manageable(visit)
        _validate_visit_schedule(session, visit, update)
        for field, value in changes.items():
            setattr(visit, field, value)
        session.flush()
        return _public_visit_data(visit)


@router.delete("/management")
def cancel_managed_visit(
    token: str = Depends(_management_token),
) -> dict[str, str]:
    with db_session() as session:
        visit = _get_managed_visit(session, token)
        _ensure_visit_is_manageable(visit)
        session.delete(visit)
        return {"message": "Votre visite a été annulée."}


@router.post("/management/photo")
def upload_managed_visitor_photo(
    photo: UploadFile = File(...),
    token: str = Depends(_management_token),
) -> dict[str, str]:
    content = photo.file.read(MAX_VISITOR_PHOTO_SIZE + 1)
    if len(content) > MAX_VISITOR_PHOTO_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="La photo doit peser 5 Mo maximum.",
        )

    with db_session() as session:
        visit = _get_managed_visit(session, token)
        visitor = visit.visiteur
        if visitor.id_visiteur is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Le profil visiteur associé est invalide.",
            )
        try:
            photo_url = store_visitor_photo(visitor.id_visiteur, content)
        except UnsupportedVisitorPhotoError as error:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=str(error),
            ) from error
        except VisitorPhotoStorageError as error:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(error),
            ) from error
        visitor.photo = photo_url
        session.flush()
        return {"photo": photo_url}
