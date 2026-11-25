from datetime import datetime
from enum import Enum

from sqlalchemy import Column, ForeignKey, Integer, Text, UniqueConstraint
from sqlmodel import Field, SQLModel


class TypeRappel(str, Enum):
    TROIS_JOURS = "TROIS_JOURS"
    JOUR_J = "JOUR_J"


class StatutRappel(str, Enum):
    EN_COURS = "EN_COURS"
    ENVOYE = "ENVOYE"
    ECHEC = "ECHEC"


class RappelVisite(SQLModel, table=True):
    __tablename__ = "rappels_visite"
    __table_args__ = (
        UniqueConstraint(
            "id_visite",
            "type_rappel",
            name="uq_rappels_visite_visite_type",
        ),
    )

    id_rappel: int | None = Field(default=None, primary_key=True)
    id_visite: int = Field(
        sa_column=Column(
            Integer,
            ForeignKey("visites.id_visite", ondelete="CASCADE"),
            nullable=False,
        )
    )
    type_rappel: TypeRappel
    statut: StatutRappel
    tentative_le: datetime
    envoye_le: datetime | None = None
    erreur: str | None = Field(
        default=None,
        sa_column=Column(Text, nullable=True),
    )
