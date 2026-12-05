from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models.storefront import SessionPass, UserWallet, WalletTransaction


def get_or_create_wallet(db: Session, user_id: uuid.UUID) -> UserWallet:
    wallet = db.execute(select(UserWallet).where(UserWallet.user_id == user_id)).scalar_one_or_none()
    if wallet is None:
        wallet = UserWallet(user_id=user_id, balance_minor=0, escrow_minor=0, currency_code="VND")
        db.add(wallet)
        db.flush()
    return wallet


def _record(
    db: Session,
    wallet: UserWallet,
    *,
    transaction_type: str,
    amount_minor: int,
    description: str,
    reference_type: str | None = None,
    reference_id: uuid.UUID | None = None,
) -> WalletTransaction:
    transaction = WalletTransaction(
        wallet_id=wallet.id,
        transaction_type=transaction_type,
        amount_minor=amount_minor,
        balance_after_minor=wallet.balance_minor,
        description=description,
        reference_type=reference_type,
        reference_id=reference_id,
    )
    db.add(transaction)
    return transaction


def credit(
    db: Session,
    user_id: uuid.UUID,
    amount_minor: int,
    *,
    transaction_type: str,
    description: str,
    reference_type: str | None = None,
    reference_id: uuid.UUID | None = None,
) -> UserWallet:
    if amount_minor <= 0:
        raise HTTPException(status_code=422, detail="Amount must be positive")
    wallet = get_or_create_wallet(db, user_id)
    wallet.balance_minor += amount_minor
    _record(
        db,
        wallet,
        transaction_type=transaction_type,
        amount_minor=amount_minor,
        description=description,
        reference_type=reference_type,
        reference_id=reference_id,
    )
    db.flush()
    return wallet


def debit(
    db: Session,
    user_id: uuid.UUID,
    amount_minor: int,
    *,
    transaction_type: str,
    description: str,
    reference_type: str | None = None,
    reference_id: uuid.UUID | None = None,
) -> UserWallet:
    if amount_minor <= 0:
        raise HTTPException(status_code=422, detail="Amount must be positive")
    wallet = get_or_create_wallet(db, user_id)
    if wallet.balance_minor < amount_minor:
        raise HTTPException(status_code=409, detail="Số dư Ví H²H không đủ")
    wallet.balance_minor -= amount_minor
    _record(
        db,
        wallet,
        transaction_type=transaction_type,
        amount_minor=-amount_minor,
        description=description,
        reference_type=reference_type,
        reference_id=reference_id,
    )
    db.flush()
    return wallet


def available_pass_count(db: Session, user_id: uuid.UUID) -> int:
    return int(
        db.execute(
            select(func.count(SessionPass.id)).where(
                SessionPass.user_id == user_id,
                SessionPass.status == "available",
            )
        ).scalar_one()
    )


def grant_pass(db: Session, user_id: uuid.UUID, order_id: uuid.UUID | None = None) -> SessionPass:
    session_pass = SessionPass(user_id=user_id, source_order_id=order_id, status="available")
    db.add(session_pass)
    db.flush()
    return session_pass


def consume_pass(db: Session, user_id: uuid.UUID) -> SessionPass | None:
    session_pass = db.execute(
        select(SessionPass)
        .where(SessionPass.user_id == user_id, SessionPass.status == "available")
        .order_by(SessionPass.created_at.asc())
        .with_for_update()
    ).scalars().first()
    if session_pass is None:
        return None
    session_pass.status = "used"
    session_pass.used_at = datetime.now(timezone.utc)
    db.flush()
    return session_pass
