from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAt, Timestamped, UUIDPrimaryKey


class AuctionListing(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "auction_listings"
    __table_args__ = (
        Index("ix_auction_listings_seller_created", "seller_profile_id", "created_at"),
        Index("ix_auction_listings_review_queue", "moderation_status", "submitted_at"),
        Index("ix_auction_listings_category_status", "category_id", "status"),
    )

    seller_profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("seller_profiles.id", ondelete="RESTRICT"), nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    condition_code: Mapped[str] = mapped_column(String(32), nullable=False)
    defects_disclosure: Mapped[str | None] = mapped_column(Text)
    included_items: Mapped[str | None] = mapped_column(Text)
    provenance_note: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft", server_default="draft")
    moderation_status: Mapped[str] = mapped_column(String(24), nullable=False, default="draft", server_default="draft")
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ListingImage(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "listing_images"
    __table_args__ = (
        UniqueConstraint("listing_id", "sort_order", name="uq_listing_image_order"),
        Index("ix_listing_images_listing", "listing_id", "sort_order"),
    )

    listing_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_listings.id", ondelete="CASCADE"), nullable=False)
    object_key: Mapped[str] = mapped_column(String(500), nullable=False, unique=True)
    image_url: Mapped[str | None] = mapped_column(String(700))
    alt_text: Mapped[str | None] = mapped_column(String(240))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    file_size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    content_type: Mapped[str | None] = mapped_column(String(100))


class ListingReview(UUIDPrimaryKey, Base):
    __tablename__ = "listing_reviews"
    __table_args__ = (
        UniqueConstraint("listing_id", "revision_number", name="uq_listing_review_revision"),
        CheckConstraint("revision_number > 0", name="revision_positive"),
        Index("ix_listing_reviews_listing_decided", "listing_id", "decided_at"),
    )

    listing_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_listings.id", ondelete="RESTRICT"), nullable=False)
    reviewer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    decision: Mapped[str] = mapped_column(String(24), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)
    revision_number: Mapped[int] = mapped_column(Integer, nullable=False)
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class AuctionSession(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "auction_sessions"
    __table_args__ = (
        UniqueConstraint("listing_id", name="uq_auction_sessions_listing"),
        CheckConstraint("starting_bid_minor >= 0", name="starting_bid_nonnegative"),
        CheckConstraint("minimum_increment_minor > 0", name="minimum_increment_positive"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        CheckConstraint("ends_at > starts_at", name="end_after_start"),
        CheckConstraint("anti_sniping_window_seconds >= 0", name="anti_sniping_window_nonnegative"),
        CheckConstraint("anti_sniping_extension_seconds >= 0", name="anti_sniping_extension_nonnegative"),
        CheckConstraint("version >= 0", name="version_nonnegative"),
        Index("ix_auction_sessions_status_starts", "status", "starts_at"),
        Index("ix_auction_sessions_status_ends", "status", "ends_at"),
    )

    listing_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_listings.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="scheduled", server_default="scheduled")
    starting_bid_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    minimum_increment_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    bid_rule_version: Mapped[str] = mapped_column(String(32), nullable=False, default="v1", server_default="v1")
    anti_sniping_window_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    anti_sniping_extension_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    settled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")


class Bid(UUIDPrimaryKey, Base):
    __tablename__ = "bids"
    __table_args__ = (
        UniqueConstraint("auction_session_id", "sequence_number", name="uq_bids_session_sequence"),
        UniqueConstraint("auction_session_id", "bidder_user_id", "idempotency_key", name="uq_bids_idempotency"),
        UniqueConstraint("id", "auction_session_id", name="uq_bids_id_session"),
        CheckConstraint("amount_minor > 0", name="amount_positive"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        CheckConstraint("sequence_number > 0", name="sequence_positive"),
        Index("ix_bids_session_amount_accepted", "auction_session_id", "amount_minor", "accepted_at"),
        Index("ix_bids_bidder_accepted", "bidder_user_id", "accepted_at"),
    )

    auction_session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_sessions.id", ondelete="RESTRICT"), nullable=False)
    bidder_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    sequence_number: Mapped[int] = mapped_column(Integer, nullable=False)
    idempotency_key: Mapped[str | None] = mapped_column(String(128))
    accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class AuctionOrder(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "auction_orders"
    __table_args__ = (
        UniqueConstraint("order_number", name="uq_auction_orders_order_number"),
        UniqueConstraint("auction_session_id", name="uq_auction_orders_session"),
        UniqueConstraint("winning_bid_id", name="uq_auction_orders_winning_bid"),
        ForeignKeyConstraint(
            ["winning_bid_id", "auction_session_id"],
            ["bids.id", "bids.auction_session_id"],
            name="fk_auction_orders_winning_bid_same_session",
            ondelete="RESTRICT",
        ),
        CheckConstraint("winning_amount_minor >= 0 AND buyer_fee_minor >= 0 AND shipping_quote_minor >= 0 AND total_due_minor >= 0", name="amounts_nonnegative"),
        CheckConstraint("deposit_paid_minor >= 0 AND deposit_paid_minor <= total_due_minor", name="deposit_not_above_total"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        Index("ix_auction_orders_buyer_created", "buyer_user_id", "created_at"),
        Index("ix_auction_orders_seller_status", "seller_profile_id", "status"),
    )

    order_number: Mapped[str] = mapped_column(String(40), nullable=False)
    auction_session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("auction_sessions.id", ondelete="RESTRICT"), nullable=False)
    winning_bid_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    buyer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    seller_profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("seller_profiles.id", ondelete="RESTRICT"), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="awaiting_payment", server_default="awaiting_payment")
    payment_status: Mapped[str] = mapped_column(String(24), nullable=False, default="unpaid", server_default="unpaid")
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    winning_amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    buyer_fee_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    shipping_quote_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    total_due_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    deposit_paid_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    awarded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    payment_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    unpaid_expired_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))