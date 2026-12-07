from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from backend_cri_ere.models.messageModel import VisitorMessage
    from backend_cri_ere.models.visitModel import Visite


class Visiteur(SQLModel, table=True):
    __tablename__ = "visiteurs"

    id_visiteur: int | None = Field(default=None, primary_key=True)
    nom: str
    prenom: str | None = None
    email: str = Field(unique=True)
    telephone: str = Field(unique=True)
    photo: str | None = Field(default=None, max_length=2048)

    visites: list["Visite"] = Relationship(
        back_populates="visiteur",
        sa_relationship_kwargs={
            "cascade": "all, delete-orphan",
            "passive_deletes": True,
        },
    )
    messages: list["VisitorMessage"] = Relationship(
        back_populates="visiteur",
        sa_relationship_kwargs={
            "cascade": "all, delete-orphan",
            "passive_deletes": True,
        },
    )
