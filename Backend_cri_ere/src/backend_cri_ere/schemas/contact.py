from pydantic import AliasChoices, BaseModel, ConfigDict, EmailStr, Field, field_validator


class PublicContactInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nom: str = Field(min_length=1, max_length=255)
    email: EmailStr = Field(max_length=254)
    contenu: str = Field(
        min_length=1,
        max_length=10000,
        validation_alias=AliasChoices("contenu", "message"),
    )

    @field_validator("nom", "contenu")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Ce champ ne peut pas être vide.")
        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if isinstance(value, str):
            return value.strip().lower()
        return value
