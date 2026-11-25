from datetime import date, datetime, time, timedelta
import logging
from zoneinfo import ZoneInfo

from sqlmodel import select

from backend_cri_ere.crud.database import db_session
from backend_cri_ere.models.timeSlotModel import CreneauHoraire
from backend_cri_ere.models.visitModel import StatutVisite, Visite

logger = logging.getLogger(__name__)
TIMEZONE = ZoneInfo("Africa/Douala")
GRACE_PERIOD = timedelta(minutes=30)


def overdue_cutoff(now: datetime | None = None) -> datetime:
    if now is None:
        current_time = datetime.now(TIMEZONE)
    elif now.tzinfo is None:
        current_time = now.replace(tzinfo=TIMEZONE)
    else:
        current_time = now.astimezone(TIMEZONE)

    return current_time.replace(tzinfo=None) - GRACE_PERIOD


def is_visit_overdue(
    visit_date: date,
    visit_end_time: time,
    now: datetime | None = None,
) -> bool:
    cutoff = overdue_cutoff(now)
    end_time = visit_end_time.replace(tzinfo=None)
    return visit_date < cutoff.date() or (
        visit_date == cutoff.date() and end_time <= cutoff.time()
    )


def mark_overdue_visits(now: datetime | None = None) -> int:
    cutoff = overdue_cutoff(now)
    seuil_date, seuil_time = cutoff.date(), cutoff.time()

    with db_session() as session:
        creneau_termine = (Visite.date_visite < seuil_date) | (
            (Visite.date_visite == seuil_date)
            & (CreneauHoraire.heure_fin <= seuil_time)
        )

        stmt = (
            select(Visite)
            .join(CreneauHoraire, Visite.id_creneau == CreneauHoraire.id_creneau)
            .where(Visite.statut == StatutVisite.EN_ATTENTE, creneau_termine)
        )
        overdue_visits = session.exec(stmt).all()

        for visit in overdue_visits:
            visit.statut = StatutVisite.NON_EFFECTUEE

    if overdue_visits:
        logger.info("Marked %s overdue visits as not completed.", len(overdue_visits))
    return len(overdue_visits)
