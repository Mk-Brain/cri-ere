from datetime import date
from enum import Enum
from typing import TYPE_CHECKING

from sqlalchemy import Column, ForeignKey, Integer
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from backend_cri_ere.models.courseModel import Parcours
    from backend_cri_ere.models.guideModel import Guide
    from backend_cri_ere.models.timeSlotModel import CreneauHoraire
    from backend_cri_ere.models.visitorModel import Visiteur


class StatutVisite(str, Enum):
    EN_ATTENTE = "EN_ATTENTE"
    EFFECTUEE = "EFFECTUEE"
    NON_EFFECTUEE = "NON_EFFECTUEE"


class Visite(SQLModel, table=True):
    __tablename__ = "visites"

    id_visite: int | None = Field(default=None, primary_key=True)
    date_visite: date
    statut: StatutVisite = Field(default=StatutVisite.EN_ATTENTE)
    nombre_personnes: int
    id_visiteur: int = Field(
        sa_column=Column(
            Integer,
            ForeignKey("visiteurs.id_visiteur", ondelete="CASCADE"),
            nullable=False,
        )
    )
    id_parcours: int = Field(foreign_key="parcours.id_parcours")
    id_creneau: int = Field(foreign_key="creneaux.id_creneau")
    id_guide: int = Field(foreign_key="guides.id_guide")

    visiteur: "Visiteur" = Relationship(back_populates="visites")
    parcours: "Parcours" = Relationship(back_populates="visites")
    creneau: "CreneauHoraire" = Relationship(back_populates="visites")
    guide: "Guide" = Relationship(back_populates="visites")
