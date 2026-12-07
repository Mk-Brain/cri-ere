from sqlalchemy import Column, ForeignKey, Integer, String
from sqlmodel import Field, SQLModel


class VisiteAcces(SQLModel, table=True):
    __tablename__ = "acces_visite"

    id_visite: int = Field(
        sa_column=Column(
            Integer,
            ForeignKey("visites.id_visite", ondelete="CASCADE"),
            primary_key=True,
        )
    )
    token_hash: str = Field(
        sa_column=Column(String(64), nullable=False, unique=True)
    )
