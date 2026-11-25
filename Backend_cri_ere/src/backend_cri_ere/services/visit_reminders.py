from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from html import escape
import logging
from zoneinfo import ZoneInfo

import resend
from resend.exceptions import ResendError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from sqlmodel import select

from backend_cri_ere.core.config import settings
from backend_cri_ere.crud.database import db_session
from backend_cri_ere.models.visitModel import StatutVisite, Visite
from backend_cri_ere.models.visitReminderModel import (
    RappelVisite,
    StatutRappel,
    TypeRappel,
)

logger = logging.getLogger(__name__)
REMINDER_TIMEZONE = ZoneInfo("Africa/Douala")
CLAIM_TIMEOUT = timedelta(minutes=30)


@dataclass(frozen=True)
class VisitReminderEmail:
    visit_id: int
    reminder_type: TypeRappel
    email: str
    visitor_name: str
    visit_date: date
    start_time: str
    end_time: str
    course_name: str
    number_of_people: int


def _reminder_emails(today: date) -> list[VisitReminderEmail]:
    reminder_dates = {
        today: TypeRappel.JOUR_J,
        today + timedelta(days=3): TypeRappel.TROIS_JOURS,
    }
    reminders: dict[tuple[int, TypeRappel], VisitReminderEmail] = {}

    with db_session() as session:
        due_visits = session.exec(
            select(Visite)
            .options(
                selectinload(Visite.visiteur),
                selectinload(Visite.parcours),
                selectinload(Visite.creneau),
            )
            .where(
                Visite.statut == StatutVisite.EN_ATTENTE,
                Visite.date_visite.in_(reminder_dates),
            )
        ).all()

        for visit in due_visits:
            if visit.id_visite is not None:
                _add_reminder(
                    reminders,
                    visit,
                    reminder_dates[visit.date_visite],
                )

        unfinished_reminders = session.exec(
            select(RappelVisite, Visite)
            .join(Visite, RappelVisite.id_visite == Visite.id_visite)
            .options(
                selectinload(Visite.visiteur),
                selectinload(Visite.parcours),
                selectinload(Visite.creneau),
            )
            .where(
                RappelVisite.statut != StatutRappel.ENVOYE,
                Visite.statut == StatutVisite.EN_ATTENTE,
                Visite.date_visite >= today,
            )
        ).all()

        for reminder, visit in unfinished_reminders:
            if visit.id_visite is not None:
                _add_reminder(reminders, visit, reminder.type_rappel)

    return list(reminders.values())


def _add_reminder(
    reminders: dict[tuple[int, TypeRappel], VisitReminderEmail],
    visit: Visite,
    reminder_type: TypeRappel,
) -> None:
    if visit.id_visite is None:
        return

    visitor_email = visit.visiteur.email.strip()
    if not visitor_email:
        logger.warning(
            "Skipping reminder for visit %s because the visitor has no email.",
            visit.id_visite,
        )
        return

    reminders[(visit.id_visite, reminder_type)] = VisitReminderEmail(
        visit_id=visit.id_visite,
        reminder_type=reminder_type,
        email=visitor_email,
        visitor_name=visit.visiteur.prenom or visit.visiteur.nom,
        visit_date=visit.date_visite,
        start_time=visit.creneau.heure_debut.strftime("%H:%M"),
        end_time=visit.creneau.heure_fin.strftime("%H:%M"),
        course_name=visit.parcours.nom,
        number_of_people=visit.nombre_personnes,
    )


def _claim_reminder(
    visit_id: int,
    reminder_type: TypeRappel,
    attempted_at: datetime,
) -> int | None:
    with db_session() as session:
        reminder = session.exec(
            select(RappelVisite)
            .where(
                RappelVisite.id_visite == visit_id,
                RappelVisite.type_rappel == reminder_type,
            )
            .with_for_update()
        ).first()

        if reminder and reminder.statut == StatutRappel.ENVOYE:
            return None
        if (
            reminder
            and reminder.statut == StatutRappel.EN_COURS
            and reminder.tentative_le > attempted_at - CLAIM_TIMEOUT
        ):
            return None

        if reminder is None:
            reminder = RappelVisite(
                id_visite=visit_id,
                type_rappel=reminder_type,
                statut=StatutRappel.EN_COURS,
                tentative_le=attempted_at,
            )
            session.add(reminder)
            try:
                session.flush()
            except IntegrityError:
                session.rollback()
                return None
        else:
            reminder.statut = StatutRappel.EN_COURS
            reminder.tentative_le = attempted_at
            reminder.erreur = None

        reminder_id = reminder.id_rappel
        if reminder_id is None:
            raise RuntimeError("A visit reminder could not be persisted.")
        session.commit()
        return reminder_id


def _update_reminder(
    reminder_id: int,
    status: StatutRappel,
    *,
    sent_at: datetime | None = None,
    error: str | None = None,
) -> None:
    with db_session() as session:
        reminder = session.get(RappelVisite, reminder_id)
        if reminder is None:
            raise RuntimeError(f"Visit reminder {reminder_id} disappeared.")
        reminder.statut = status
        reminder.envoye_le = sent_at
        reminder.erreur = error[:2000] if error else None


def _send_reminder_email(reminder: VisitReminderEmail) -> None:
    visitor_name = escape(reminder.visitor_name)
    course_name = escape(reminder.course_name)
    visit_date = reminder.visit_date.strftime("%d/%m/%Y")
    timing = (
        "dans trois jours"
        if reminder.reminder_type == TypeRappel.TROIS_JOURS
        else "aujourd’hui"
    )
    subject = (
        "Rappel : votre visite au CRI-ERE dans 3 jours"
        if reminder.reminder_type == TypeRappel.TROIS_JOURS
        else "Rappel : votre visite au CRI-ERE a lieu aujourd’hui"
    )
    people_label = (
        "personne" if reminder.number_of_people == 1 else "personnes"
    )
    text_body = (
        f"Bonjour {reminder.visitor_name},\n\n"
        f"Nous vous rappelons que votre visite au CRI-ERE aura lieu {timing}.\n\n"
        f"Date : {visit_date}\n"
        f"Horaire : {reminder.start_time} - {reminder.end_time}\n"
        f"Visite : {reminder.course_name}\n"
        f"Nombre de visiteurs : {reminder.number_of_people} {people_label}\n\n"
        "L’équipe du CRI-ERE"
    )
    html_body = (
        f"<p>Bonjour {visitor_name},</p>"
        f"<p>Nous vous rappelons que votre visite au CRI-ERE aura lieu {timing}.</p>"
        "<ul>"
        f"<li><strong>Date :</strong> {visit_date}</li>"
        f"<li><strong>Horaire :</strong> {reminder.start_time} - "
        f"{reminder.end_time}</li>"
        f"<li><strong>Visite :</strong> {course_name}</li>"
        f"<li><strong>Nombre de visiteurs :</strong> "
        f"{reminder.number_of_people} {people_label}</li>"
        "</ul>"
        "<p>L’équipe du CRI-ERE</p>"
    )

    resend.api_key = settings.RESEND_API_KEY
    params: resend.Emails.SendParams = {
        "from": "CRI-ERE <admin@criere.aclclouds.online>",
        "to": [reminder.email],
        "subject": subject,
        "text": text_body,
        "html": html_body,
    }
    resend.Emails.send(params=params)


def send_daily_visit_reminders(today: date | None = None) -> None:
    run_date = today or datetime.now(REMINDER_TIMEZONE).date()
    attempted_at = datetime.now(timezone.utc).replace(tzinfo=None)

    for reminder in _reminder_emails(run_date):
        reminder_id = _claim_reminder(
            reminder.visit_id,
            reminder.reminder_type,
            attempted_at,
        )
        if reminder_id is None:
            continue

        try:
            _send_reminder_email(reminder)
        except ResendError as error:
            _update_reminder(
                reminder_id,
                StatutRappel.ECHEC,
                error=str(error),
            )
            logger.exception(
                "Failed to send %s reminder for visit %s.",
                reminder.reminder_type.value,
                reminder.visit_id,
            )
            continue

        _update_reminder(
            reminder_id,
            StatutRappel.ENVOYE,
            sent_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        logger.info(
            "Sent %s reminder for visit %s.",
            reminder.reminder_type.value,
            reminder.visit_id,
        )
