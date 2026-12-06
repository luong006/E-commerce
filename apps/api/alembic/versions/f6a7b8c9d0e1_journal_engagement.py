"""Add journal likes, views and subscriptions.

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-12-05
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f6a7b8c9d0e1"
down_revision: Union[str, None] = "e5f6a7b8c9d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "journal_posts",
        sa.Column("view_count", sa.Integer(), server_default=sa.text("0"), nullable=False),
    )

    op.create_table(
        "journal_post_likes",
        sa.Column("post_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["journal_posts.id"],
            name=op.f("fk_journal_post_likes_post_id_journal_posts"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_journal_post_likes_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_journal_post_likes")),
        sa.UniqueConstraint("post_id", "user_id", name=op.f("uq_journal_post_likes_post_user")),
    )
    op.create_index(
        op.f("ix_journal_post_likes_post_created"),
        "journal_post_likes",
        ["post_id", "created_at"],
        unique=False,
    )

    op.create_table(
        "journal_subscriptions",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_journal_subscriptions_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_journal_subscriptions")),
        sa.UniqueConstraint("user_id", name=op.f("uq_journal_subscriptions_user")),
    )


def downgrade() -> None:
    op.drop_table("journal_subscriptions")
    op.drop_index(op.f("ix_journal_post_likes_post_created"), table_name="journal_post_likes")
    op.drop_table("journal_post_likes")
    op.drop_column("journal_posts", "view_count")
