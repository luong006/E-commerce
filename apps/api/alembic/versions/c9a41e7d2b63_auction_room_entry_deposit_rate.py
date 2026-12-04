"""Persist value-based auction room entry deposit rate.

Revision ID: c9a41e7d2b63
Revises: b72d4b8c91e0
Create Date: 2026-12-04
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c9a41e7d2b63"
down_revision: Union[str, None] = "b72d4b8c91e0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("auction_rooms") as batch_op:
        batch_op.add_column(sa.Column("entry_deposit_rate_bps", sa.Integer(), server_default="500", nullable=False))
        batch_op.create_check_constraint(
            "entry_deposit_rate_valid",
            "entry_deposit_rate_bps BETWEEN 1 AND 10000",
        )


def downgrade() -> None:
    with op.batch_alter_table("auction_rooms") as batch_op:
        batch_op.drop_constraint("entry_deposit_rate_valid", type_="check")
        batch_op.drop_column("entry_deposit_rate_bps")
