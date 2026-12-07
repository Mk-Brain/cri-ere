from typing import TYPE_CHECKING

from sqlmodel import Column, Field, Relationship, SQLModel, Text

if TYPE_CHECKING:
    from backend_cri_ere.models.visitModel import Visite


class Parcours(SQLModel, table=True):
    __tablename__ = "parcours"

    id_parcours: int | None = Field(default=None, primary_key=True)
    nom: str
    description: str | None = Field(default=None, sa_column=Column(Text))

    visites: list["Visite"] = Relationship(back_populates="parcours")
