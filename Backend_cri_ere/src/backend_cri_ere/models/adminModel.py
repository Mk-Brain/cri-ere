from typing import TYPE_CHECKING

from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from backend_cri_ere.models.messageModel import VisitorMessage


class Administrateur(SQLModel, table=True):
    __tablename__ = "administrateurs"

    id_administrateur: str | None = Field(default=None, primary_key=True)
    nom: str
    prenom: str | None = None
    email: str = Field(unique=True, nullable=False)

    messages: list["VisitorMessage"] = Relationship(
        back_populates="administrateur"
    )
