from __future__ import annotations

import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models.auction import AuctionListing, AuctionOrder, AuctionSession, Bid
from app.db.models.identity import SellerProfile, User
from app.db.models.operations import PaymentAttempt
from app.db.session import get_session
from app.identity.auth import CurrentUser, get_current_user, require_role


router = APIRouter(prefix="/api/v1/auctions", tags=["auctions"])


def utc_datetime(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class PlaceBidRequest(BaseModel):
    amount_minor: int = Field(gt=0)
    idempotency_key: str | None = Field(default=None, max_length=128)


@router.get("", summary="List auction sessions")
def list_auctions(
    db: Session = Depends(get_session),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    now = datetime.now(timezone.utc)
    result = db.execute(
        select(AuctionSession)
        .join(AuctionListing, AuctionListing.id == AuctionSession.listing_id)
        .where(AuctionListing.moderation_status == "approved")
        .order_by(AuctionSession.ends_at.asc())
        .limit(limit)
        .offset(offset)
    )
    sessions = result.scalars().all()
    items = []
    for session in sessions:
        listing = db.get(AuctionListing, session.listing_id)
        seller = db.get(SellerProfile, listing.seller_profile_id)
        highest = db.execute(
            select(func.max(Bid.amount_minor)).where(Bid.auction_session_id == session.id)
        ).scalar_one_or_none()
        bid_count = db.execute(
            select(func.count(Bid.id)).where(Bid.auction_session_id == session.id)
        ).scalar_one()
        current_amount = highest if highest is not None else session.starting_bid_minor
        minimum_bid = current_amount + session.minimum_increment_minor if highest is not None else session.starting_bid_minor

        effective_status = session.status
        starts_at = utc_datetime(session.starts_at)
        ends_at = utc_datetime(session.ends_at)
        if starts_at <= now < ends_at and effective_status == "scheduled":
            effective_status = "live"
        elif now >= ends_at:
            effective_status = "ended"

        items.append({
            "auction_session_id": str(session.id),
            "listing_id": str(listing.id),
            "title": listing.title,
            "description": listing.description,
            "condition_code": listing.condition_code,
            "defects_disclosure": listing.defects_disclosure,
            "included_items": listing.included_items,
            "seller_name": seller.seller_name if seller else None,
            "status": effective_status,
            "currency_code": session.currency_code,
            "starting_bid_minor": session.starting_bid_minor,
            "current_bid_minor": highest,
            "minimum_bid_minor": minimum_bid,
            "minimum_increment_minor": session.minimum_increment_minor,
            "bid_count": bid_count,
            "starts_at": session.starts_at.isoformat(),
            "ends_at": session.ends_at.isoformat(),
        })
    return {"items": items, "limit": limit, "offset": offset}


@router.get("/{auction_session_id}", summary="Get one auction session")
def get_auction(auction_session_id: uuid.UUID, db: Session = Depends(get_session)):
    session = db.get(AuctionSession, auction_session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Auction session not found")
    listing = db.get(AuctionListing, session.listing_id)
    if listing is None:
        raise HTTPException(status_code=404, detail="Auction listing not found")
    seller = db.get(SellerProfile, listing.seller_profile_id)

    bids = db.execute(
        select(Bid).where(Bid.auction_session_id == session.id).order_by(Bid.accepted_at.desc(), Bid.sequence_number.desc())
    ).scalars().all()
    highest = bids[0] if bids else None
    now = datetime.now(timezone.utc)

    effective_status = session.status
    starts_at = utc_datetime(session.starts_at)
    ends_at = utc_datetime(session.ends_at)
    if starts_at <= now < ends_at and effective_status == "scheduled":
        effective_status = "live"
    elif now >= ends_at:
        effective_status = "ended"

    minimum_bid = (
        highest.amount_minor + session.minimum_increment_minor
        if highest is not None
        else session.starting_bid_minor
    )

    history = [{
        "bid_id": str(bid.id),
        "amount_minor": bid.amount_minor,
        "sequence_number": bid.sequence_number,
        "accepted_at": bid.accepted_at.isoformat(),
    } for bid in bids]

    return {
        "auction_session_id": str(session.id),
        "listing_id": str(listing.id),
        "title": listing.title,
        "description": listing.description,
        "condition_code": listing.condition_code,
        "defects_disclosure": listing.defects_disclosure,
        "included_items": listing.included_items,
        "provenance_note": listing.provenance_note,
        "seller_name": seller.seller_name if seller else None,
        "status": effective_status,
        "currency_code": session.currency_code,
        "starting_bid_minor": session.starting_bid_minor,
        "current_bid_minor": highest.amount_minor if highest else None,
        "minimum_bid_minor": minimum_bid,
        "minimum_increment_minor": session.minimum_increment_minor,
        "starts_at": session.starts_at.isoformat(),
        "ends_at": session.ends_at.isoformat(),
        "bid_history": history,
    }


@router.post("/{auction_session_id}/bids", status_code=status.HTTP_201_CREATED, summary="Place an immutable bid")
def place_bid(
    auction_session_id: uuid.UUID,
    payload: PlaceBidRequest,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    session = db.execute(
        select(AuctionSession)
        .where(AuctionSession.id == auction_session_id)
        .with_for_update()
    ).scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Auction session not found")

    listing = db.get(AuctionListing, session.listing_id)
    if listing is None or listing.moderation_status != "approved":
        raise HTTPException(status_code=409, detail="Auction listing is not approved")

    bidder = current.user
    bidder_user_id = bidder.id
    if bidder.account_status != "active":
        raise HTTPException(status_code=404, detail="Active bidder account not found")

    if payload.idempotency_key:
        existing = db.execute(
            select(Bid).where(
                Bid.auction_session_id == session.id,
                Bid.bidder_user_id == bidder_user_id,
                Bid.idempotency_key == payload.idempotency_key,
            )
        ).scalar_one_or_none()
        if existing:
            return {
                "accepted": True,
                "idempotent": True,
                "bid_id": str(existing.id),
                "amount_minor": existing.amount_minor,
            }

    now = datetime.now(timezone.utc)
    starts_at = utc_datetime(session.starts_at)
    ends_at = utc_datetime(session.ends_at)
    if now < starts_at:
        raise HTTPException(status_code=409, detail="Auction has not started")
    if now >= ends_at:
        raise HTTPException(status_code=409, detail="Auction has ended")

    highest = db.execute(
        select(Bid)
        .where(Bid.auction_session_id == session.id)
        .order_by(Bid.amount_minor.desc(), Bid.accepted_at.asc(), Bid.sequence_number.asc())
        .limit(1)
    ).scalar_one_or_none()

    minimum_bid = (
        highest.amount_minor + session.minimum_increment_minor
        if highest is not None
        else session.starting_bid_minor
    )
    if payload.amount_minor < minimum_bid:
        raise HTTPException(
            status_code=422,
            detail={"minimum_bid_minor": minimum_bid, "current_bid_minor": highest.amount_minor if highest else None},
        )

    sequence_number = db.execute(
        select(func.coalesce(func.max(Bid.sequence_number), 0) + 1)
        .where(Bid.auction_session_id == session.id)
    ).scalar_one()

    bid = Bid(
        auction_session_id=session.id,
        bidder_user_id=bidder_user_id,
        amount_minor=payload.amount_minor,
        currency_code=session.currency_code,
        sequence_number=sequence_number,
        idempotency_key=payload.idempotency_key,
        accepted_at=now,
    )
    db.add(bid)
    db.flush()

    if session.anti_sniping_window_seconds > 0:
        remaining = (ends_at - now).total_seconds()
        if 0 < remaining <= session.anti_sniping_window_seconds:
            base_end = max(ends_at, now)
            session.ends_at = base_end + timedelta(seconds=session.anti_sniping_extension_seconds)

    db.commit()
    db.refresh(bid)
    return {
        "accepted": True,
        "idempotent": False,
        "bid_id": str(bid.id),
        "amount_minor": bid.amount_minor,
        "minimum_next_bid_minor": bid.amount_minor + session.minimum_increment_minor,
    }


@router.post("/{auction_session_id}/settle", summary="Settle ended auction")
def settle_auction(
    auction_session_id: uuid.UUID,
    current=Depends(require_role("MODERATOR", "ADMIN")),
    db: Session = Depends(get_session),
):
    session = db.execute(
        select(AuctionSession)
        .where(AuctionSession.id == auction_session_id)
        .with_for_update()
    ).scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Auction session not found")

    existing = db.execute(
        select(AuctionOrder).where(AuctionOrder.auction_session_id == session.id)
    ).scalar_one_or_none()
    if existing:
        return {
            "settled": True,
            "idempotent": True,
            "auction_order_id": str(existing.id),
            "winning_bid_id": str(existing.winning_bid_id),
        }

    now = datetime.now(timezone.utc)
    if now < utc_datetime(session.ends_at):
        raise HTTPException(status_code=409, detail="Auction has not ended")

    highest = db.execute(
        select(Bid)
        .where(Bid.auction_session_id == session.id)
        .order_by(Bid.amount_minor.desc(), Bid.accepted_at.asc(), Bid.sequence_number.asc())
        .limit(1)
    ).scalar_one_or_none()

    if highest is None:
        session.status = "ended_no_bids"
        session.settled_at = now
        db.commit()
        return {"settled": True, "winner": None, "status": session.status}

    listing = db.get(AuctionListing, session.listing_id)
    seller = db.get(SellerProfile, listing.seller_profile_id)
    winner = db.get(User, highest.bidder_user_id)
    if winner is None:
        raise HTTPException(status_code=409, detail="Winning bidder account missing")

    deadline = now + timedelta(hours=24)
    order_number = f"AUC-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{secrets.token_hex(4).upper()}"
    order = AuctionOrder(
        order_number=order_number,
        auction_session_id=session.id,
        winning_bid_id=highest.id,
        buyer_user_id=winner.id,
        seller_profile_id=seller.id,
        status="awaiting_payment",
        payment_status="unpaid",
        currency_code=session.currency_code,
        winning_amount_minor=highest.amount_minor,
        buyer_fee_minor=0,
        shipping_quote_minor=0,
        total_due_minor=highest.amount_minor,
        payment_due_at=deadline,
        awarded_at=now,
    )
    db.add(order)
    db.flush()

    attempt = PaymentAttempt(
        auction_order_id=order.id,
        attempt_number=1,
        provider_code="SIMULATED",
        status="created",
        amount_minor=order.total_due_minor,
        currency_code=order.currency_code,
        idempotency_key=f"h2h-auction-{order.id}-1",
    )
    db.add(attempt)
    session.status = "ended_with_winner"
    session.settled_at = now
    db.commit()
    db.refresh(order)

    return {
        "settled": True,
        "idempotent": False,
        "auction_order_id": str(order.id),
        "winning_bid_id": str(highest.id),
        "winner_user_id": str(winner.id),
        "payment_deadline": deadline.isoformat(),
    }
