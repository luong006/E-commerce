"""Persist auction room callout history.

Revision ID: b72d4b8c91e0
Revises: 8e02a0f26b7b
Create Date: 2026-12-04
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b72d4b8c91e0"
down_revision: Union[str, None] = "8e02a0f26b7b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "auction_room_callout_events",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("room_lot_id", sa.Uuid(), nullable=False),
        sa.Column("sequence_number", sa.Integer(), nullable=False),
        sa.Column("callout_count", sa.Integer(), nullable=False),
        sa.Column("bid_id", sa.Uuid(), nullable=True),
        sa.Column("amount_minor", sa.BigInteger(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["bid_id"], ["bids.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["room_lot_id"], ["auction_room_lots.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("room_lot_id", "sequence_number", name="uq_auction_room_callout_sequence"),
        sa.CheckConstraint("sequence_number > 0", name="sequence_positive"),
        sa.CheckConstraint("callout_count BETWEEN 1 AND 3", name="callout_count_valid"),
        sa.CheckConstraint("amount_minor >= 0", name="amount_nonnegative"),
    )
    op.create_index(
        "ix_auction_room_callout_lot_created",
        "auction_room_callout_events",
        ["room_lot_id", "occurred_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_auction_room_callout_lot_created", table_name="auction_room_callout_events")
    op.drop_table("auction_room_callout_events")
