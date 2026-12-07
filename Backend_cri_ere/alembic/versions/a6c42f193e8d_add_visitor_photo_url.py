"""Add visitor photo URL.

Revision ID: a6c42f193e8d
Revises: d2f918a641b0
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a6c42f193e8d"
down_revision: Union[str, Sequence[str], None] = "d2f918a641b0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "visiteurs",
        sa.Column("photo", sa.String(length=2048), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("visiteurs", "photo")
