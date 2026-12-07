from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator


RequiredText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=255),
]
OptionalText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=255),
]


class PublicVisitorInput(BaseModel):
    nom: RequiredText
    prenom: OptionalText = None
    email: EmailStr = Field(max_length=254)
    telephone: RequiredText = Field(max_length=50)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("prenom", mode="after")
    @classmethod
    def empty_prenom_to_none(cls, value: str | None) -> str | None:
        return value or None


class PublicVisitInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date_visite: date
    nombre_personnes: int = Field(ge=1)
    id_parcours: int
    id_creneau: int
    id_guide: int


class PublicReservationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    visiteur: PublicVisitorInput
    visite: PublicVisitInput


class PublicVisitUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date_visite: date | None = None
    nombre_personnes: int | None = Field(default=None, ge=1)
    id_parcours: int | None = Field(default=None, gt=0)
    id_creneau: int | None = Field(default=None, gt=0)
    id_guide: int | None = Field(default=None, gt=0)
