from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAt, Timestamped, UUIDPrimaryKey


class Category(UUIDPrimaryKey, Base):
    __tablename__ = "categories"

    parent_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"))
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(140), nullable=False, unique=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))


class Brand(UUIDPrimaryKey, Base):
    __tablename__ = "brands"

    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    slug: Mapped[str] = mapped_column(String(140), nullable=False, unique=True)
    logo_object_key: Mapped[str | None] = mapped_column(String(500))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))


class BlindboxProduct(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "blindbox_products"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_blindbox_products_slug"),
        Index("ix_blindbox_products_status_published", "status", "published_at"),
        Index("ix_blindbox_products_category_status", "category_id", "status"),
    )

    brand_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("brands.id", ondelete="RESTRICT"), nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    slug: Mapped[str] = mapped_column(String(260), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    series_name: Mapped[str | None] = mapped_column(String(160))
    seal_condition: Mapped[str] = mapped_column(String(32), nullable=False, default="sealed", server_default="sealed")
    randomness_type: Mapped[str] = mapped_column(String(32), nullable=False, default="random", server_default="random")
    duplicates_possible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))
    randomness_disclosure: Mapped[dict[str, object] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft", server_default="draft", index=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BlindboxProductImage(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "blindbox_product_images"
    __table_args__ = (
        UniqueConstraint("product_id", "sort_order", name="uq_blindbox_product_image_order"),
        Index("ix_blindbox_product_images_product", "product_id", "sort_order"),
    )

    product_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_products.id", ondelete="CASCADE"), nullable=False)
    object_key: Mapped[str] = mapped_column(String(500), nullable=False, unique=True)
    alt_text: Mapped[str | None] = mapped_column(String(240))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")


class BlindboxSku(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "blindbox_skus"
    __table_args__ = (
        UniqueConstraint("sku_code", name="uq_blindbox_skus_sku_code"),
        CheckConstraint("price_minor >= 0", name="price_nonnegative"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        Index("ix_blindbox_skus_product_status", "product_id", "status"),
    )

    product_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_products.id", ondelete="RESTRICT"), nullable=False)
    sku_code: Mapped[str] = mapped_column(String(80), nullable=False)
    variant_label: Mapped[str | None] = mapped_column(String(160))
    price_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="VND", server_default="VND")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="active", server_default="active")


class ShopInventory(Base):
    __tablename__ = "shop_inventory"
    __table_args__ = (
        CheckConstraint("on_hand_qty >= 0", name="on_hand_nonnegative"),
        CheckConstraint("reserved_qty >= 0", name="reserved_nonnegative"),
        CheckConstraint("reserved_qty <= on_hand_qty", name="reserved_not_above_on_hand"),
        CheckConstraint("version >= 0", name="version_nonnegative"),
    )

    sku_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_skus.id", ondelete="RESTRICT"), primary_key=True)
    on_hand_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    reserved_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class InventoryMovement(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "inventory_movements"
    __table_args__ = (
        CheckConstraint("quantity_delta <> 0", name="quantity_delta_nonzero"),
        Index("ix_inventory_movements_sku_occurred", "sku_id", "occurred_at"),
    )

    sku_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_skus.id", ondelete="RESTRICT"), nullable=False)
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    movement_type: Mapped[str] = mapped_column(String(32), nullable=False)
    quantity_delta: Mapped[int] = mapped_column(Integer, nullable=False)
    reference_type: Mapped[str | None] = mapped_column(String(40))
    reference_id: Mapped[uuid.UUID | None] = mapped_column()
    reason: Mapped[str | None] = mapped_column(Text)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Cart(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "carts"
    __table_args__ = (
        CheckConstraint(
            "(user_id IS NOT NULL AND guest_token_hash IS NULL) OR "
            "(user_id IS NULL AND guest_token_hash IS NOT NULL)",
            name="exactly_one_owner",
        ),
        Index("ix_carts_user_status", "user_id", "status"),
    )

    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    guest_token_hash: Mapped[str | None] = mapped_column(String(128), unique=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="active", server_default="active")
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class CartItem(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "sku_id", name="uq_cart_items_cart_sku"),
        CheckConstraint("quantity > 0", name="quantity_positive"),
    )

    cart_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("carts.id", ondelete="CASCADE"), nullable=False)
    sku_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_skus.id", ondelete="RESTRICT"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class ShopOrder(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "shop_orders"
    __table_args__ = (
        UniqueConstraint("order_number", name="uq_shop_orders_order_number"),
        CheckConstraint("subtotal_minor >= 0 AND shipping_minor >= 0 AND discount_minor >= 0 AND total_minor >= 0", name="amounts_nonnegative"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        Index("ix_shop_orders_buyer_created", "buyer_user_id", "created_at"),
        Index("ix_shop_orders_status_created", "status", "created_at"),
    )

    order_number: Mapped[str] = mapped_column(String(40), nullable=False)
    buyer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="awaiting_payment", server_default="awaiting_payment")
    payment_status: Mapped[str] = mapped_column(String(24), nullable=False, default="unpaid", server_default="unpaid")
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    subtotal_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    shipping_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    discount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    total_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    shipping_address_snapshot: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    policy_snapshot: Mapped[dict[str, object] | None] = mapped_column(JSON)
    placed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    payment_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ShopOrderItem(UUIDPrimaryKey, Base):
    __tablename__ = "shop_order_items"
    __table_args__ = (
        CheckConstraint("unit_price_minor >= 0 AND quantity > 0 AND line_total_minor >= 0", name="item_amounts_valid"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
    )

    shop_order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shop_orders.id", ondelete="RESTRICT"), nullable=False, index=True)
    sku_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_skus.id", ondelete="RESTRICT"), nullable=False)
    product_title_snapshot: Mapped[str] = mapped_column(String(240), nullable=False)
    sku_code_snapshot: Mapped[str] = mapped_column(String(80), nullable=False)
    randomness_disclosure_snapshot: Mapped[str] = mapped_column(Text, nullable=False)
    unit_price_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    line_total_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)


class InventoryReservation(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "inventory_reservations"
    __table_args__ = (
        UniqueConstraint("shop_order_id", "sku_id", name="uq_inventory_reservation_order_sku"),
        CheckConstraint("quantity > 0", name="quantity_positive"),
        CheckConstraint("status IN ('active', 'consumed', 'released', 'expired')", name="status_valid"),
        Index("ix_inventory_reservations_status_expiry", "status", "expires_at"),
    )

    sku_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("blindbox_skus.id", ondelete="RESTRICT"), nullable=False)
    shop_order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shop_orders.id", ondelete="RESTRICT"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active", server_default="active")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class CollectorCardSet(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "collector_card_sets"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_collector_card_sets_slug"),
        CheckConstraint("total_cards > 0", name="collector_card_set_total_positive"),
    )

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    total_cards: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft", server_default="draft")


class CollectorCardTemplate(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "collector_card_templates"
    __table_args__ = (
        UniqueConstraint("card_set_id", "card_number", name="uq_collector_card_set_number"),
        UniqueConstraint("card_set_id", "title", name="uq_collector_card_set_title"),
        CheckConstraint("card_number >= 1", name="collector_card_number_positive"),
        CheckConstraint("weight_permille >= 1", name="collector_card_weight_positive"),
        Index("ix_collector_card_templates_set_rarity", "card_set_id", "rarity"),
    )

    card_set_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("collector_card_sets.id", ondelete="CASCADE"), nullable=False)
    card_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    wish_message: Mapped[str | None] = mapped_column(Text)
    rarity: Mapped[str] = mapped_column(String(32), nullable=False)
    serial_prefix: Mapped[str] = mapped_column(String(24), nullable=False)
    weight_permille: Mapped[int] = mapped_column(Integer, nullable=False)
    artwork_key: Mapped[str | None] = mapped_column(String(500))
    external_card_id: Mapped[str | None] = mapped_column(String(40))
    card_type: Mapped[str | None] = mapped_column(String(80))
    frame_type: Mapped[str | None] = mapped_column(String(40))
    market_rarity: Mapped[str | None] = mapped_column(String(80))
    set_code: Mapped[str | None] = mapped_column(String(80))
    source_url: Mapped[str | None] = mapped_column(String(500))


class CollectorCardAllocation(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "collector_card_allocations"
    __table_args__ = (
        UniqueConstraint("shop_order_item_id", "allocation_index", name="uq_collector_card_allocation_index"),
        Index("ix_collector_card_allocations_template", "card_template_id"),
        Index("ix_collector_card_allocations_order", "shop_order_id"),
    )

    shop_order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shop_orders.id", ondelete="RESTRICT"), nullable=False)
    shop_order_item_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shop_order_items.id", ondelete="RESTRICT"), nullable=False)
    card_template_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("collector_card_templates.id", ondelete="RESTRICT"), nullable=False)
    buyer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    allocation_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    random_seed_hash: Mapped[str] = mapped_column(String(128), nullable=False)


class UserCollectorCard(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "user_collector_cards"
    __table_args__ = (
        UniqueConstraint("user_id", "allocation_id", name="uq_user_collector_card_allocation"),
        Index("ix_user_collector_cards_user_rarity", "user_id", "rarity"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    allocation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("collector_card_allocations.id", ondelete="RESTRICT"), nullable=False)
    card_template_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("collector_card_templates.id", ondelete="RESTRICT"), nullable=False)
    rarity: Mapped[str] = mapped_column(String(32), nullable=False)
    acquired_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())