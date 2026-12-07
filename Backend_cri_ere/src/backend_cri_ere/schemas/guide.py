from typing import Any

from sqlmodel import Field, SQLModel


class GuideBase(SQLModel):
    nom: str
    prenom: str | None = None
    telephone: str = Field(unique=True)


class GuidePublic(GuideBase):
    id_guide: int
    visites: Any


class GuideCreate(GuideBase):
    pass


class GuideUpdate(GuideBase):
    pass
