from typing import Any

from sqlmodel import SQLModel


class ParcoursBase(SQLModel):
    nom: str
    description: str | None = None


class ParcoursPublic(ParcoursBase):
    id_parcours: int
    visites: Any


class ParcoursCreate(ParcoursBase):
    pass


class ParcoursUpdate(ParcoursBase):
    pass
