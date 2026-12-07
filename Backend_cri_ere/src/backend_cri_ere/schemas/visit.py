from datetime import date

from pydantic import EmailStr, Field, field_validator
from sqlmodel import SQLModel

from backend_cri_ere.models.visitModel import StatutVisite
from backend_cri_ere.schemas.course import ParcoursPublic
from backend_cri_ere.schemas.guide import GuidePublic
from backend_cri_ere.schemas.time_slot import CreneauHorairePublic
from backend_cri_ere.schemas.visitor import VisiteurPublic


class VisiteBase(SQLModel):
    date_visite: date
    statut: StatutVisite = StatutVisite.EN_ATTENTE
    nombre_personnes: int


class VisitePublic(VisiteBase):
    id_visite: int
    id_visiteur: int
    id_parcours: int
    id_creneau: int
    id_guide: int
    visiteur: VisiteurPublic
    parcours: ParcoursPublic
    creneau: CreneauHorairePublic
    guide: GuidePublic


class VisteCreate(VisiteBase):
    id_visiteur: int
    id_parcours: int
    id_creneau: int
    id_guide: int


class VisteUpdate(VisiteBase):
    date_visite: date | None = None
    statut: StatutVisite | None = None
    nombre_personnes: int | None = None
    id_visiteur: int | None = None
    id_parcours: int | None = None
    id_creneau: int | None = None
    id_guide: int | None = None


class VisiteStatusUpdate(SQLModel):
    status: StatutVisite


class VisitEmailRequest(SQLModel):
    sujet: str = Field(min_length=1, max_length=255)
    contenu: str = Field(min_length=1, max_length=10000)

    @field_validator("sujet", "contenu")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Ce champ ne peut pas être vide.")
        return value


class VisitEmailResponse(SQLModel):
    message: str


class PrivateVisitorInput(SQLModel):
    id_visiteur: int | None = Field(default=None, gt=0)
    nom: str = Field(min_length=1, max_length=255)
    prenom: str | None = Field(default=None, max_length=255)
    email: EmailStr = Field(max_length=254)
    telephone: str = Field(min_length=1, max_length=50)

    @field_validator("nom", "telephone")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Ce champ ne peut pas être vide.")
        return value

    @field_validator("prenom", mode="after")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class PrivateVisitInput(SQLModel):
    date_visite: date
    nombre_personnes: int = Field(ge=1)
    id_parcours: int
    id_creneau: int
    id_guide: int


class PrivateVisitCreationInput(SQLModel):
    visiteur: PrivateVisitorInput
    visite: PrivateVisitInput
