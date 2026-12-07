from datetime import UTC, datetime
from enum import Enum
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Column, ForeignKey, Integer
from sqlmodel import Field, Relationship, SQLModel

from backend_cri_ere.models.visitorModel import Visiteur

if TYPE_CHECKING:
    from backend_cri_ere.models.adminModel import Administrateur


class StatutMessage(str, Enum):
    NON_LU = "NON_LU"
    LU = "LU"
    REPONDU = "REPONDU"


class VisitorMessage(SQLModel, table=True):
    __tablename__ = "messages"

    id_message: int | None = Field(default=None, primary_key=True)
    contenu: str
    date_envoi: datetime = Field(
        default_factory=lambda: datetime.now(UTC).replace(tzinfo=None)
    )
    statut: StatutMessage = Field(default=StatutMessage.NON_LU)
    nom: str | None = Field(default=None, max_length=255)
    email: str = Field(max_length=254)
    id_visiteur: int | None = Field(
        sa_column=Column(
            Integer,
            ForeignKey("visiteurs.id_visiteur", ondelete="CASCADE"),
            nullable=True,
        )
    )
    id_message_parent: int | None = Field(
        default=None,
        sa_column=Column(
            Integer,
            ForeignKey("messages.id_message", ondelete="CASCADE"),
            nullable=True,
        ),
    )
    id_administrateur: str | None = Field(
        default=None,
        foreign_key="administrateurs.id_administrateur",
    )

    visiteur: Optional[Visiteur] = Relationship(back_populates="messages")
    message_parent: Optional["VisitorMessage"] = Relationship(
        back_populates="reponses",
        sa_relationship_kwargs={
            "remote_side": "VisitorMessage.id_message",
            "foreign_keys": "VisitorMessage.id_message_parent",
        },
    )
    reponses: list["VisitorMessage"] = Relationship(
        back_populates="message_parent",
        sa_relationship_kwargs={
            "foreign_keys": "VisitorMessage.id_message_parent",
            "cascade": "all, delete-orphan",
            "passive_deletes": True,
            "order_by": "VisitorMessage.date_envoi",
        },
    )
    administrateur: Optional["Administrateur"] = Relationship(
        back_populates="messages"
    )
