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
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, CreatedAt, Timestamped, UUIDPrimaryKey


class JournalPost(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "journal_posts"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_journal_posts_slug"),
        Index("ix_journal_posts_status_published", "status", "published_at"),
    )

    slug: Mapped[str] = mapped_column(String(220), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(700))
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="published", server_default="published")
    view_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class JournalPostLike(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "journal_post_likes"
    __table_args__ = (
        UniqueConstraint("post_id", "user_id", name="uq_journal_post_likes_post_user"),
        Index("ix_journal_post_likes_post_created", "post_id", "created_at"),
    )

    post_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("journal_posts.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class JournalSubscription(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "journal_subscriptions"
    __table_args__ = (
        UniqueConstraint("user_id", name="uq_journal_subscriptions_user"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class JournalComment(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "journal_comments"
    __table_args__ = (
        Index("ix_journal_comments_post_created", "post_id", "created_at"),
    )

    post_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("journal_posts.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)


class UserWallet(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "user_wallets"
    __table_args__ = (
        UniqueConstraint("user_id", name="uq_user_wallets_user"),
        CheckConstraint("balance_minor >= 0", name="balance_nonnegative"),
        CheckConstraint("escrow_minor >= 0", name="escrow_nonnegative"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    balance_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    escrow_minor: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0, server_default="0")
    currency_code: Mapped[str] = mapped_column(String(3), nullable=False, default="VND", server_default="VND")


class WalletTransaction(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "wallet_transactions"
    __table_args__ = (
        Index("ix_wallet_transactions_wallet_created", "wallet_id", "created_at"),
        CheckConstraint("amount_minor <> 0", name="amount_nonzero"),
    )

    wallet_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("user_wallets.id", ondelete="CASCADE"), nullable=False)
    transaction_type: Mapped[str] = mapped_column(String(32), nullable=False)
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    balance_after_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reference_type: Mapped[str | None] = mapped_column(String(40))
    reference_id: Mapped[uuid.UUID | None] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class SessionPass(UUIDPrimaryKey, Timestamped, Base):
    __tablename__ = "session_passes"
    __table_args__ = (
        CheckConstraint("status IN ('available', 'used', 'expired')", name="status_valid"),
        Index("ix_session_passes_user_status", "user_id", "status"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    source_order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("shop_orders.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="available", server_default="available")
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
