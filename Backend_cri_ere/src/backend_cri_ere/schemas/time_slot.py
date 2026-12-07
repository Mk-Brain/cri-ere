from datetime import time
from typing import Any

from sqlmodel import SQLModel


class CreneauHoraireBase(SQLModel):
    heure_debut: time
    heure_fin: time


class CreneauHorairePublic(CreneauHoraireBase):
    id_creneau: int
    visites: Any


class CreneauHoraireCreate(CreneauHoraireBase):
    pass


class CreneauHoraireUpdate(CreneauHoraireBase):
    pass
