from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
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
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAt, Timestamped, UUIDPrimaryKey


class RecommerceProduct(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "recommerce_products"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_recommerce_products_slug"),
        CheckConstraint("price_minor >= 0", name="price_nonnegative"),
        CheckConstraint("stock_quantity >= 0 AND reserved_quantity >= 0 AND reserved_quantity <= stock_quantity", name="stock_valid"),
        Index("ix_recommerce_products_status_category", "status", "category_id"),
        Index("ix_recommerce_products_seller_created", "seller_profile_id", "created_at"),
    )

    seller_profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("seller_profiles.id", ondelete="RESTRICT"), nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    slug: Mapped[str] = mapped_column(String(260), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    condition_code: Mapped[str] = mapped_column(String(32), nullable=False)
    defects_disclosure: Mapped[str | None] = mapped_column(Text)
    included_items: Mapped[str | None] = mapped_column(Text)
    price_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="VND", server_default="VND")
    stock_quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    reserved_quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft", server_default="draft")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RecommerceProductImage(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "recommerce_product_images"
    __table_args__ = (
        UniqueConstraint("product_id", "sort_order", name="uq_recommerce_product_image_order"),
        Index("ix_recommerce_product_images_product", "product_id", "sort_order"),
    )

    product_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommerce_products.id", ondelete="CASCADE"), nullable=False)
    image_url: Mapped[str] = mapped_column(String(700), nullable=False)
    alt_text: Mapped[str | None] = mapped_column(String(240))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")


class RecommerceCartItem(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "recommerce_cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "product_id", name="uq_recommerce_cart_product"),
        CheckConstraint("quantity > 0", name="quantity_positive"),
        Index("ix_recommerce_cart_items_cart", "cart_id"),
    )

    cart_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("carts.id", ondelete="CASCADE"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommerce_products.id", ondelete="RESTRICT"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)


class RecommerceOrder(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "recommerce_orders"
    __table_args__ = (
        UniqueConstraint("order_number", name="uq_recommerce_orders_order_number"),
        CheckConstraint("subtotal_minor >= 0 AND shipping_minor >= 0 AND total_minor >= 0", name="amounts_nonnegative"),
        Index("ix_recommerce_orders_buyer_created", "buyer_user_id", "created_at"),
        Index("ix_recommerce_orders_status_created", "status", "created_at"),
    )

    order_number: Mapped[str] = mapped_column(String(40), nullable=False)
    buyer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="awaiting_payment", server_default="awaiting_payment")
    payment_status: Mapped[str] = mapped_column(String(24), nullable=False, default="unpaid", server_default="unpaid")
    payment_method: Mapped[str] = mapped_column(String(24), nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="VND", server_default="VND")
    subtotal_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    shipping_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    total_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    shipping_address_snapshot: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    payment_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RecommerceOrderItem(UUIDPrimaryKey, Base):
    __tablename__ = "recommerce_order_items"
    __table_args__ = (
        CheckConstraint("unit_price_minor >= 0 AND quantity > 0 AND line_total_minor >= 0", name="item_amounts_valid"),
        Index("ix_recommerce_order_items_order", "order_id"),
    )

    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommerce_orders.id", ondelete="RESTRICT"), nullable=False)
    product_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommerce_products.id", ondelete="RESTRICT"), nullable=False)
    product_title_snapshot: Mapped[str] = mapped_column(String(240), nullable=False)
    condition_snapshot: Mapped[str] = mapped_column(String(32), nullable=False)
    unit_price_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    line_total_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)


class RecommerceReview(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "recommerce_reviews"
    __table_args__ = (
        UniqueConstraint("product_id", "buyer_user_id", name="uq_recommerce_review_product_buyer"),
        CheckConstraint("stars BETWEEN 1 AND 5", name="stars_range"),
        Index("ix_recommerce_reviews_product_created", "product_id", "created_at"),
    )

    product_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommerce_products.id", ondelete="CASCADE"), nullable=False)
    buyer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    order_item_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("recommerce_order_items.id", ondelete="RESTRICT"), nullable=False)
    stars: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(Text, nullable=False)


class AuctionRoom(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "auction_rooms"
    __table_args__ = (
        CheckConstraint("entry_deposit_minor >= 0", name="entry_deposit_nonnegative"),
        CheckConstraint("entry_deposit_rate_bps BETWEEN 1 AND 10000", name="entry_deposit_rate_valid"),
        CheckConstraint("callout_interval_seconds BETWEEN 3 AND 10", name="callout_interval_valid"),
        CheckConstraint("countdown_seconds BETWEEN 10 AND 15", name="countdown_valid"),
        Index("ix_auction_rooms_status_starts", "status", "starts_at"),
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="scheduled", server_default="scheduled")
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="VND", server_default="VND")
    entry_deposit_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    entry_deposit_rate_bps: Mapped[int] = mapped_column(Integer, nullable=False, default=500, server_default="500")
    lot_deposit_rate_bps: Mapped[int] = mapped_column(Integer, nullable=False, default=1000, server_default="1000")
    countdown_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=15, server_default="15")
    callout_interval_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=5, server_default="5")
    current_position: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))


class AuctionRoomLot(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "auction_room_lots"
    __table_args__ = (
        UniqueConstraint("room_id", "position", name="uq_auction_room_lot_position"),
        UniqueConstraint("auction_session_id", name="uq_auction_room_session"),
        CheckConstraint("position > 0", name="position_positive"),
        CheckConstraint("callout_count BETWEEN 0 AND 3", name="callout_count_valid"),
        Index("ix_auction_room_lots_room_status", "room_id", "status"),
    )

    room_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_rooms.id", ondelete="CASCADE"), nullable=False)
    auction_session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_sessions.id", ondelete="RESTRICT"), nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued", server_default="queued")
    callout_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    callout_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    winner_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    winning_bid_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bids.id", ondelete="SET NULL"))
    product_deposit_minor: Mapped[int | None] = mapped_column(BigInteger)
    sold_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuctionRoomCalloutEvent(UUIDPrimaryKey, Base):
    __tablename__ = "auction_room_callout_events"
    __table_args__ = (
        UniqueConstraint("room_lot_id", "sequence_number", name="uq_auction_room_callout_sequence"),
        CheckConstraint("sequence_number > 0", name="sequence_positive"),
        CheckConstraint("callout_count BETWEEN 1 AND 3", name="callout_count_valid"),
        CheckConstraint("amount_minor >= 0", name="amount_nonnegative"),
        Index("ix_auction_room_callout_lot_created", "room_lot_id", "occurred_at"),
    )

    room_lot_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_room_lots.id", ondelete="CASCADE"), nullable=False)
    sequence_number: Mapped[int] = mapped_column(Integer, nullable=False)
    callout_count: Mapped[int] = mapped_column(Integer, nullable=False)
    bid_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("bids.id", ondelete="SET NULL"))
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class AuctionRoomParticipant(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "auction_room_participants"
    __table_args__ = (
        UniqueConstraint("room_id", "user_id", name="uq_auction_room_participant"),
        CheckConstraint("entry_deposit_minor >= 0", name="participant_deposit_nonnegative"),
        Index("ix_auction_room_participants_user", "user_id", "status"),
    )

    room_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_rooms.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    entry_deposit_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="deposit_pending", server_default="deposit_pending")
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    deposit_paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deposit_refunded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuctionRoomDepositEvent(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "auction_room_deposit_events"
    __table_args__ = (
        CheckConstraint("amount_minor > 0", name="amount_positive"),
        Index("ix_auction_room_deposit_events_participant", "participant_id", "created_at"),
    )

    participant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_room_participants.id", ondelete="RESTRICT"), nullable=False)
    room_lot_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("auction_room_lots.id", ondelete="RESTRICT"))
    event_type: Mapped[str] = mapped_column(String(24), nullable=False)
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="simulated_confirmed", server_default="simulated_confirmed")
    reference_code: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
