from datetime import time
from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from backend_cri_ere.models.visitModel import Visite


class CreneauHoraire(SQLModel, table=True):
    __tablename__ = "creneaux"

    id_creneau: int | None = Field(default=None, primary_key=True)
    heure_debut: time
    heure_fin: time

    visites: list["Visite"] = Relationship(back_populates="creneau")
