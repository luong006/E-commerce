"""collector cards and checkout metadata

Revision ID: 0002_collector_cards
Revises: 0001_h2h_initial
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_collector_cards"
down_revision: Union[str, None] = "0001_h2h_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "collector_card_sets",
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("slug", sa.String(length=180), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("total_cards", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=24), server_default="draft", nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.CheckConstraint("total_cards > 0", name=op.f("ck_collector_card_sets_collector_card_set_total_positive")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_collector_card_sets")),
        sa.UniqueConstraint("slug", name=op.f("uq_collector_card_sets_slug")),
    )
    op.create_table(
        "collector_card_templates",
        sa.Column("card_set_id", sa.Uuid(), nullable=False),
        sa.Column("card_number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("wish_message", sa.Text(), nullable=True),
        sa.Column("rarity", sa.String(length=32), nullable=False),
        sa.Column("serial_prefix", sa.String(length=24), nullable=False),
        sa.Column("weight_permille", sa.Integer(), nullable=False),
        sa.Column("artwork_key", sa.String(length=500), nullable=True),
        sa.Column("external_card_id", sa.String(length=40), nullable=True),
        sa.Column("card_type", sa.String(length=80), nullable=True),
        sa.Column("frame_type", sa.String(length=40), nullable=True),
        sa.Column("market_rarity", sa.String(length=80), nullable=True),
        sa.Column("set_code", sa.String(length=80), nullable=True),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.CheckConstraint("card_number >= 1", name=op.f("ck_collector_card_templates_collector_card_number_positive")),
        sa.CheckConstraint("weight_permille >= 1", name=op.f("ck_collector_card_templates_collector_card_weight_positive")),
        sa.ForeignKeyConstraint(["card_set_id"], ["collector_card_sets.id"], name=op.f("fk_collector_card_templates_card_set_id_collector_card_sets"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_collector_card_templates")),
        sa.UniqueConstraint("card_set_id", "card_number", name="uq_collector_card_set_number"),
        sa.UniqueConstraint("card_set_id", "title", name="uq_collector_card_set_title"),
    )
    op.create_index("ix_collector_card_templates_set_rarity", "collector_card_templates", ["card_set_id", "rarity"])

    op.create_table(
        "collector_card_allocations",
        sa.Column("shop_order_id", sa.Uuid(), nullable=False),
        sa.Column("shop_order_item_id", sa.Uuid(), nullable=False),
        sa.Column("card_template_id", sa.Uuid(), nullable=False),
        sa.Column("buyer_user_id", sa.Uuid(), nullable=False),
        sa.Column("allocation_index", sa.Integer(), server_default="1", nullable=False),
        sa.Column("random_seed_hash", sa.String(length=128), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.ForeignKeyConstraint(["buyer_user_id"], ["users.id"], name=op.f("fk_collector_card_allocations_buyer_user_id_users"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["card_template_id"], ["collector_card_templates.id"], name=op.f("fk_collector_card_allocations_card_template_id_collector_card_templates"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["shop_order_id"], ["shop_orders.id"], name=op.f("fk_collector_card_allocations_shop_order_id_shop_orders"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["shop_order_item_id"], ["shop_order_items.id"], name=op.f("fk_collector_card_allocations_shop_order_item_id_shop_order_items"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_collector_card_allocations")),
        sa.UniqueConstraint("shop_order_item_id", "allocation_index", name="uq_collector_card_allocation_index"),
    )
    op.create_index("ix_collector_card_allocations_template", "collector_card_allocations", ["card_template_id"])
    op.create_index("ix_collector_card_allocations_order", "collector_card_allocations", ["shop_order_id"])

    op.create_table(
        "user_collector_cards",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("allocation_id", sa.Uuid(), nullable=False),
        sa.Column("card_template_id", sa.Uuid(), nullable=False),
        sa.Column("rarity", sa.String(length=32), nullable=False),
        sa.Column("acquired_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.ForeignKeyConstraint(["allocation_id"], ["collector_card_allocations.id"], name=op.f("fk_user_collector_cards_allocation_id_collector_card_allocations"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["card_template_id"], ["collector_card_templates.id"], name=op.f("fk_user_collector_cards_card_template_id_collector_card_templates"), ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_user_collector_cards_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_collector_cards")),
        sa.UniqueConstraint("user_id", "allocation_id", name="uq_user_collector_card_allocation"),
    )
    op.create_index("ix_user_collector_cards_user_rarity", "user_collector_cards", ["user_id", "rarity"])


def downgrade() -> None:
    op.drop_index("ix_user_collector_cards_user_rarity", table_name="user_collector_cards")
    op.drop_table("user_collector_cards")
    op.drop_index("ix_collector_card_allocations_order", table_name="collector_card_allocations")
    op.drop_index("ix_collector_card_allocations_template", table_name="collector_card_allocations")
    op.drop_table("collector_card_allocations")
    op.drop_index("ix_collector_card_templates_set_rarity", table_name="collector_card_templates")
    op.drop_table("collector_card_templates")
    op.drop_table("collector_card_sets")
