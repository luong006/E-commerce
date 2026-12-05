from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models.storefront import JournalPost, WalletTransaction
from app.db.session import get_session
from app.identity.auth import CurrentUser, get_current_user
from app.storefront.wallet import (
    available_pass_count,
    credit,
    debit,
    get_or_create_wallet,
)

router = APIRouter(prefix="/api/v1", tags=["storefront"])


class WalletAmountRequest(BaseModel):
    amount_minor: int = Field(gt=0, le=50_000_000)


@router.get("/journal", summary="List published journal posts")
def list_journal(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_session),
):
    posts = db.execute(
        select(JournalPost)
        .where(JournalPost.status == "published")
        .order_by(JournalPost.published_at.desc().nullslast(), JournalPost.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).scalars().all()
    return {
        "items": [
            {
                "id": str(post.id),
                "slug": post.slug,
                "title": post.title,
                "body": post.body,
                "image_url": post.image_url,
                "published_at": post.published_at.isoformat() if post.published_at else None,
            }
            for post in posts
        ],
        "limit": limit,
        "offset": offset,
    }


def _wallet_payload(db: Session, user_id) -> dict[str, object]:
    wallet = get_or_create_wallet(db, user_id)
    db.commit()
    db.refresh(wallet)
    return {
        "balance_minor": wallet.balance_minor,
        "escrow_minor": wallet.escrow_minor,
        "currency_code": wallet.currency_code,
        "session_passes": available_pass_count(db, user_id),
    }


@router.get("/wallet", summary="Get the current user's wallet")
def get_wallet(current: CurrentUser = Depends(get_current_user), db: Session = Depends(get_session)):
    return _wallet_payload(db, current.user.id)


@router.post("/wallet/topup", summary="Top up the H2H wallet")
def top_up_wallet(
    payload: WalletAmountRequest,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    credit(
        db,
        current.user.id,
        payload.amount_minor,
        transaction_type="topup",
        description="Nạp tiền vào Ví H²H",
    )
    db.commit()
    return _wallet_payload(db, current.user.id)


@router.post("/wallet/withdraw", summary="Withdraw from the H2H wallet")
def withdraw_wallet(
    payload: WalletAmountRequest,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    debit(
        db,
        current.user.id,
        payload.amount_minor,
        transaction_type="withdraw",
        description="Rút tiền từ Ví H²H",
    )
    db.commit()
    return _wallet_payload(db, current.user.id)


@router.get("/wallet/transactions", summary="List wallet transactions")
def list_wallet_transactions(
    limit: int = Query(default=50, ge=1, le=200),
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    wallet = get_or_create_wallet(db, current.user.id)
    db.commit()
    transactions = db.execute(
        select(WalletTransaction)
        .where(WalletTransaction.wallet_id == wallet.id)
        .order_by(WalletTransaction.created_at.desc())
        .limit(limit)
    ).scalars().all()
    return {
        "items": [
            {
                "id": str(item.id),
                "transaction_type": item.transaction_type,
                "amount_minor": item.amount_minor,
                "balance_after_minor": item.balance_after_minor,
                "description": item.description,
                "reference_type": item.reference_type,
                "reference_id": str(item.reference_id) if item.reference_id else None,
                "created_at": item.created_at.isoformat(),
            }
            for item in transactions
        ]
    }
