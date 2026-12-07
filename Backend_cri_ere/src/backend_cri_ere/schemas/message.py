from datetime import datetime

from sqlmodel import Field, SQLModel

from backend_cri_ere.models.messageModel import StatutMessage
from backend_cri_ere.schemas.visitor import VisiteurPublic


class VisitorMessageBase(SQLModel):
    contenu: str
    date_envoi: datetime
    statut: StatutMessage = Field(default=StatutMessage.NON_LU)


class VisitorMessageReplyCreate(SQLModel):
    contenu: str = Field(min_length=1, max_length=10000)


class VisitorMessageReplyPublic(SQLModel):
    id_message: int
    contenu: str
    date_envoi: datetime
    nom: str | None = None
    email: str
    id_administrateur: str | None = None


class VisitorMessagePublic(VisitorMessageBase):
    id_message: int
    nom: str | None = None
    email: str = Field(max_length=254)
    visiteur: VisiteurPublic | None = None
    reponses: list[VisitorMessageReplyPublic] = Field(default_factory=list)


class VisitorMessageCreate(VisitorMessageBase):
    id_visiteur: int
    nom: str | None = None
    email: str | None = None


class VisitorMessageUpdate(VisitorMessageBase):
    pass


class VisitorMessageUpdateStatus(SQLModel):
    status: StatutMessage
