from typing import Any

from sqlmodel import Field, SQLModel


class VisiteurBase(SQLModel):
    nom: str
    prenom: str | None = None
    email: str = Field(unique=True)
    telephone: str = Field(unique=True)
    photo: str | None = Field(default=None, max_length=2048)


class VisiteurPublic(VisiteurBase):
    id_visiteur: int
    visites: Any
    messages: Any


class VisiteurCreate(VisiteurBase):
    pass


class VisiteurUpdate(VisiteurBase):
    pass


class VisitorLookupResponse(SQLModel):
    nom: str
    prenom: str | None = None
    email: str
