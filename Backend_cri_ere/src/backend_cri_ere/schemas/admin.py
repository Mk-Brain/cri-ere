from sqlmodel import Field, SQLModel


class AdminBase(SQLModel):
    nom: str
    prenom: str | None = None
    email: str = Field(unique=True, nullable=False)


class AdminPublic(AdminBase):
    id_administrateur: str


class AdminCreate(AdminBase):
    pass
