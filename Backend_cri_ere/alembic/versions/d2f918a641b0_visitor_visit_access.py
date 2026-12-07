"""Add secure visitor access links for visit management.

Revision ID: d2f918a641b0
Revises: c4d7a8e291f0
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d2f918a641b0"
down_revision: Union[str, Sequence[str], None] = "c4d7a8e291f0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "acces_visite",
        sa.Column("id_visite", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.ForeignKeyConstraint(
            ["id_visite"],
            ["visites.id_visite"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id_visite"),
        sa.UniqueConstraint("token_hash"),
    )


def downgrade() -> None:
    op.drop_table("acces_visite")
