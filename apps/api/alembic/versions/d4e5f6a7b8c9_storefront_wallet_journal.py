"""Add journal posts, H2H wallets, wallet transactions and session passes.

Revision ID: d4e5f6a7b8c9
Revises: c9a41e7d2b63
Create Date: 2026-12-05
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d4e5f6a7b8c9"
down_revision: Union[str, None] = "c9a41e7d2b63"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "journal_posts",
        sa.Column("slug", sa.String(length=220), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("image_url", sa.String(length=700), nullable=True),
        sa.Column("status", sa.String(length=24), server_default="published", nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_journal_posts")),
        sa.UniqueConstraint("slug", name=op.f("uq_journal_posts_slug")),
    )
    op.create_index(op.f("ix_journal_posts_status_published"), "journal_posts", ["status", "published_at"], unique=False)

    op.create_table(
        "user_wallets",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("balance_minor", sa.BigInteger(), server_default="0", nullable=False),
        sa.Column("escrow_minor", sa.BigInteger(), server_default="0", nullable=False),
        sa.Column("currency_code", sa.String(length=3), server_default="VND", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.CheckConstraint("balance_minor >= 0", name=op.f("ck_user_wallets_balance_nonnegative")),
        sa.CheckConstraint("escrow_minor >= 0", name=op.f("ck_user_wallets_escrow_nonnegative")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_user_wallets_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_wallets")),
        sa.UniqueConstraint("user_id", name=op.f("uq_user_wallets_user")),
    )

    op.create_table(
        "wallet_transactions",
        sa.Column("wallet_id", sa.Uuid(), nullable=False),
        sa.Column("transaction_type", sa.String(length=32), nullable=False),
        sa.Column("amount_minor", sa.BigInteger(), nullable=False),
        sa.Column("balance_after_minor", sa.BigInteger(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("reference_type", sa.String(length=40), nullable=True),
        sa.Column("reference_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint("amount_minor <> 0", name=op.f("ck_wallet_transactions_amount_nonzero")),
        sa.ForeignKeyConstraint(["wallet_id"], ["user_wallets.id"], name=op.f("fk_wallet_transactions_wallet_id_user_wallets"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_wallet_transactions")),
    )
    op.create_index(op.f("ix_wallet_transactions_wallet_created"), "wallet_transactions", ["wallet_id", "created_at"], unique=False)

    op.create_table(
        "session_passes",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("source_order_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=24), server_default="available", nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.CheckConstraint("status IN ('available', 'used', 'expired')", name=op.f("ck_session_passes_status_valid")),
        sa.ForeignKeyConstraint(["source_order_id"], ["shop_orders.id"], name=op.f("fk_session_passes_source_order_id_shop_orders"), ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_session_passes_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_session_passes")),
    )
    op.create_index(op.f("ix_session_passes_user_status"), "session_passes", ["user_id", "status"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_session_passes_user_status"), table_name="session_passes")
    op.drop_table("session_passes")
    op.drop_index(op.f("ix_wallet_transactions_wallet_created"), table_name="wallet_transactions")
    op.drop_table("wallet_transactions")
    op.drop_table("user_wallets")
    op.drop_index(op.f("ix_journal_posts_status_published"), table_name="journal_posts")
    op.drop_table("journal_posts")
