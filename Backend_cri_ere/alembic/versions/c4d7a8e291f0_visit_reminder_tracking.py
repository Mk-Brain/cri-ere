"""Track visit reminder emails.

Revision ID: c4d7a8e291f0
Revises: 168662b0e69a
Create Date: 2026-11-22
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c4d7a8e291f0"
down_revision: Union[str, Sequence[str], None] = "168662b0e69a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "rappels_visite",
        sa.Column("id_rappel", sa.Integer(), nullable=False),
        sa.Column(
            "id_visite",
            sa.Integer(),
            sa.ForeignKey("visites.id_visite", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "type_rappel",
            sa.Enum("TROIS_JOURS", "JOUR_J", name="typerappel"),
            nullable=False,
        ),
        sa.Column(
            "statut",
            sa.Enum("EN_COURS", "ENVOYE", "ECHEC", name="statutrappel"),
            nullable=False,
        ),
        sa.Column("tentative_le", sa.DateTime(), nullable=False),
        sa.Column("envoye_le", sa.DateTime(), nullable=True),
        sa.Column("erreur", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id_rappel"),
        sa.UniqueConstraint(
            "id_visite",
            "type_rappel",
            name="uq_rappels_visite_visite_type",
        ),
    )


def downgrade() -> None:
    op.drop_table("rappels_visite")
