from contextlib import asynccontextmanager
from datetime import datetime
from zoneinfo import ZoneInfo

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
import boto3
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
from .core.config import settings
from backend_cri_ere.services.visit_reminders import send_daily_visit_reminders
from backend_cri_ere.services.visit_status import mark_overdue_visits
from backend_cri_ere.api.private.visite import router as visite_router
from backend_cri_ere.api.private.parcours import router as parcours_router
from backend_cri_ere.api.private.guides import router as guides_router
from backend_cri_ere.api.private.creneau import router as creneaux_router
from backend_cri_ere.api.private.message import router as messages_router
from backend_cri_ere.api.private.visiteur import router as visiteur_router
from backend_cri_ere.api.public.contact import router as contact_router
from backend_cri_ere.api.public.reservation import router as reservation_router

import backend_cri_ere.services.firebase
import backend_cri_ere.models

REMINDER_TIMEZONE = ZoneInfo("Africa/Douala")


@asynccontextmanager
async def lifespan(_: FastAPI):
    scheduler = AsyncIOScheduler(timezone=REMINDER_TIMEZONE)
    startup_time = datetime.now(REMINDER_TIMEZONE)
    scheduler.add_job(
        send_daily_visit_reminders,
        CronTrigger(hour=9, minute=40, timezone=REMINDER_TIMEZONE),
        id="visit_reminders",
        next_run_time=startup_time,
        max_instances=1,
        coalesce=True,
    )
    scheduler.add_job(
        mark_overdue_visits,
        IntervalTrigger(minutes=5, timezone=REMINDER_TIMEZONE),
        id="overdue_visit_status",
        next_run_time=startup_time,
        max_instances=1,
        coalesce=True,
    )
    scheduler.start()
    try:
        yield
    finally:
        scheduler.shutdown(wait=False)


app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

app.include_router(
    visite_router,
)
app.include_router(
    parcours_router,
)
app.include_router(
    guides_router,
)
app.include_router(
    creneaux_router,
)
app.include_router(messages_router)
app.include_router(visiteur_router)
app.include_router(reservation_router)
app.include_router(contact_router)
# Injection de la liste CORS configurée
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            str(origin).rstrip("/") for origin in settings.BACKEND_CORS_ORIGINS
        ],
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
print(f"BACKEND_CORS_ORIGINS: {settings.BACKEND_CORS_ORIGINS}")


@app.get("/")
def read_root():
    return {
        "message": f"Bienvenu sur l'API {settings.PROJECT_NAME} !",
    }


@app.get("/health")
def check_health():
    return {"message": "OK"}


def start():
    uvicorn.run("backend_cri_ere.main:app", host="0.0.0.0", port=8000, reload=True)
