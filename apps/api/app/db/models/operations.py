from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    JSON,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAt, UUIDPrimaryKey


ORDER_REFERENCE_XOR = (
    "(shop_order_id IS NOT NULL AND auction_order_id IS NULL) OR "
    "(shop_order_id IS NULL AND auction_order_id IS NOT NULL)"
)

PAYMENT_ORDER_REFERENCE_XOR = (
    "(shop_order_id IS NOT NULL AND auction_order_id IS NULL AND recommerce_order_id IS NULL) OR "
    "(shop_order_id IS NULL AND auction_order_id IS NOT NULL AND recommerce_order_id IS NULL) OR "
    "(shop_order_id IS NULL AND auction_order_id IS NULL AND recommerce_order_id IS NOT NULL)"
)


class AuditEvent(UUIDPrimaryKey, Base):
    __tablename__ = "audit_events"
    __table_args__ = (
        Index("ix_audit_events_entity_occurred", "entity_type", "entity_id", "occurred_at"),
        Index("ix_audit_events_actor_occurred", "actor_user_id", "occurred_at"),
    )

    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action_code: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[uuid.UUID | None] = mapped_column()
    before_data: Mapped[dict[str, object] | None] = mapped_column(JSON)
    after_data: Mapped[dict[str, object] | None] = mapped_column(JSON)
    reason: Mapped[str | None] = mapped_column(Text)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class PaymentAttempt(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "payment_attempts"
    __table_args__ = (
        CheckConstraint(PAYMENT_ORDER_REFERENCE_XOR, name="exactly_one_order"),
        CheckConstraint("amount_minor >= 0", name="amount_nonnegative"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        UniqueConstraint("provider_code", "idempotency_key", name="uq_payment_provider_idempotency"),
        UniqueConstraint("provider_code", "provider_intent_id", name="uq_payment_provider_intent"),
        Index("ix_payment_attempts_shop_status", "shop_order_id", "status"),
        Index("ix_payment_attempts_auction_status", "auction_order_id", "status"),
        Index("ix_payment_attempts_recommerce_status", "recommerce_order_id", "status"),
        Index("ix_payment_attempts_status_updated", "status", "updated_at"),
    )

    shop_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("shop_orders.id", ondelete="RESTRICT"))
    auction_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("auction_orders.id", ondelete="RESTRICT"))
    recommerce_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("recommerce_orders.id", ondelete="RESTRICT"))
    attempt_number: Mapped[int] = mapped_column(nullable=False)
    provider_code: Mapped[str] = mapped_column(String(40), nullable=False)
    provider_intent_id: Mapped[str | None] = mapped_column(String(160))
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="created", server_default="created")
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    failure_code: Mapped[str | None] = mapped_column(String(80))
    initiated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class PaymentEvent(UUIDPrimaryKey, Base):
    __tablename__ = "payment_events"
    __table_args__ = (
        UniqueConstraint("provider_event_id", name="uq_payment_events_provider_event"),
        Index("ix_payment_events_attempt_received", "payment_attempt_id", "received_at"),
    )

    payment_attempt_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("payment_attempts.id", ondelete="RESTRICT"), nullable=False)
    provider_event_id: Mapped[str] = mapped_column(String(180), nullable=False)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    verified_payload: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Refund(UUIDPrimaryKey, Base):
    __tablename__ = "refunds"
    __table_args__ = (
        CheckConstraint("amount_minor > 0", name="amount_positive"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        Index("ix_refunds_payment_status", "payment_attempt_id", "status"),
    )

    payment_attempt_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("payment_attempts.id", ondelete="RESTRICT"), nullable=False)
    provider_refund_id: Mapped[str | None] = mapped_column(String(180), unique=True)
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="requested", server_default="requested")
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    requested_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Shipment(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "shipments"
    __table_args__ = (
        CheckConstraint(ORDER_REFERENCE_XOR, name="exactly_one_order"),
        CheckConstraint("shipping_fee_minor >= 0", name="shipping_fee_nonnegative"),
        CheckConstraint("length(currency_code) = 3", name="currency_iso_length"),
        CheckConstraint(
            "(fulfillment_type = 'SHOP' AND shop_order_id IS NOT NULL AND seller_user_id IS NULL) OR "
            "(fulfillment_type = 'C2C_SELLER' AND auction_order_id IS NOT NULL AND seller_user_id IS NOT NULL)",
            name="fulfillment_owner_matches_order",
        ),
        UniqueConstraint("shop_order_id", name="uq_shipments_shop_order"),
        UniqueConstraint("auction_order_id", name="uq_shipments_auction_order"),
        Index("ix_shipments_tracking_number", "tracking_number"),
    )

    shop_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("shop_orders.id", ondelete="RESTRICT"))
    auction_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("auction_orders.id", ondelete="RESTRICT"))
    seller_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    fulfillment_type: Mapped[str] = mapped_column(String(24), nullable=False)
    carrier_code: Mapped[str | None] = mapped_column(String(60))
    tracking_number: Mapped[str | None] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="ready_to_ship", server_default="ready_to_ship")
    shipping_fee_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False)
    dispatch_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    handed_over_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class ShipmentEvent(UUIDPrimaryKey, Base):
    __tablename__ = "shipment_events"
    __table_args__ = (Index("ix_shipment_events_shipment_occurred", "shipment_id", "occurred_at"),)

    shipment_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shipments.id", ondelete="RESTRICT"), nullable=False)
    event_code: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    event_data: Mapped[dict[str, object] | None] = mapped_column(JSON)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class SupportCase(UUIDPrimaryKey, Base):
    __tablename__ = "support_cases"
    __table_args__ = (
        CheckConstraint(ORDER_REFERENCE_XOR, name="exactly_one_order"),
        Index("ix_support_cases_status_opened", "status", "opened_at"),
        Index("ix_support_cases_assignee_status", "assigned_to_user_id", "status"),
    )

    opened_by_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    shop_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("shop_orders.id", ondelete="RESTRICT"))
    auction_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("auction_orders.id", ondelete="RESTRICT"))
    case_type: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="open", server_default="open")
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    resolution_code: Mapped[str | None] = mapped_column(String(60))
    assigned_to_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SupportMessage(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "support_messages"
    __table_args__ = (Index("ix_support_messages_case_created", "support_case_id", "created_at"),)

    support_case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("support_cases.id", ondelete="RESTRICT"), nullable=False)
    sender_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_object_keys: Mapped[list[str] | None] = mapped_column(JSON)


class Notification(UUIDPrimaryKey, Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_user_read_created", "user_id", "read_at", "created_at"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    notification_type: Mapped[str] = mapped_column(String(60), nullable=False)
    entity_type: Mapped[str | None] = mapped_column(String(60))
    entity_id: Mapped[uuid.UUID | None] = mapped_column()
    payload: Mapped[dict[str, object] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))