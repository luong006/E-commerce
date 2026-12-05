from datetime import datetime, timedelta, timezone
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.auction import AuctionListing, AuctionOrder, AuctionSession, Bid
from app.db.models.blindbox import Category
from app.db.models.identity import Role, SellerProfile, User, UserRole
from app.db.models.operations import PaymentAttempt
from app.db.models.storefront import UserWallet
from app.db.session import get_session
from app.main import app
from app.identity.auth import hash_password
from app.db.models.marketplace import AuctionRoom, AuctionRoomCalloutEvent, AuctionRoomDepositEvent, AuctionRoomLot, AuctionRoomParticipant
from app.auction.router import process_auction_room_tick


@pytest.fixture()
def auction_api(tmp_path):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'auction-mvp.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)

    now = datetime.now(timezone.utc)
    with Session(engine) as db:
        bidder = User(email_normalized="bidder@example.test", display_name="Bidder", account_status="active", password_hash=hash_password("secure123"))
        seller_user = User(email_normalized="seller@example.test", display_name="Seller", account_status="active")
        db.add_all([bidder, seller_user])
        db.flush()
        db.add(UserWallet(user_id=bidder.id, balance_minor=2_000_000))
        db.flush()

        seller = SellerProfile(
            user_id=seller_user.id,
            seller_name="Demo Seller",
            onboarding_status="active",
        )
        db.add(seller)
        db.flush()

        category = Category(name="Collectibles", slug="collectibles", is_active=True)
        db.add(category)
        db.flush()

        listing = AuctionListing(
            seller_profile_id=seller.id,
            category_id=category.id,
            title="Demo collectible console",
            description="Used retro console",
            condition_code="used_good",
            defects_disclosure="Minor edge scratches",
            status="active",
            moderation_status="approved",
            approved_at=now,
        )
        db.add(listing)
        db.flush()

        auction = AuctionSession(
            listing_id=listing.id,
            status="live",
            starting_bid_minor=500000,
            minimum_increment_minor=50000,
            currency_code="VND",
            starts_at=now - timedelta(hours=1),
            ends_at=now + timedelta(hours=24),
            bid_rule_version="demo-v1",
            anti_sniping_window_seconds=0,
            anti_sniping_extension_seconds=0,
        )
        db.add(auction)
        db.commit()
        ids = {"auction": str(auction.id), "bidder": str(bidder.id)}

    def override_session():
        with Session(engine, autoflush=False) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        login = client.post("/api/v1/auth/login", json={"email": "bidder@example.test", "password": "secure123"})
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        yield client, ids, engine, headers
    app.dependency_overrides.clear()
    engine.dispose()


def test_auction_list_and_detail(auction_api):
    client, ids, engine, headers = auction_api

    listed = client.get("/api/v1/auctions")
    assert listed.status_code == 200
    assert listed.json()["items"][0]["title"] == "Demo collectible console"

    detail = client.get(f"/api/v1/auctions/{ids['auction']}")
    assert detail.status_code == 200
    assert detail.json()["minimum_bid_minor"] == 500000


def test_bid_below_minimum_is_rejected(auction_api):
    client, ids, engine, headers = auction_api

    response = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        headers=headers,
        json={"amount_minor": 499999},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["minimum_bid_minor"] == 500000


def test_bid_acceptance_and_idempotency(auction_api):
    client, ids, engine, headers = auction_api

    first = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        headers=headers,
        json={
            "amount_minor": 550000,
            "idempotency_key": "demo-bid-1",
        },
    )
    assert first.status_code == 201
    assert first.json()["accepted"] is True

    second = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        headers=headers,
        json={
            "amount_minor": 550000,
            "idempotency_key": "demo-bid-1",
        },
    )
    assert second.status_code == 201
    assert second.json()["idempotent"] is True

    too_low = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        headers=headers,
        json={"amount_minor": 500000},
    )
    assert too_low.status_code == 422
    assert too_low.json()["detail"]["minimum_bid_minor"] == 600000


def test_settlement_requires_role_and_is_idempotent(auction_api):
    client, ids, engine, headers = auction_api

    bid = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        headers=headers,
        json={"amount_minor": 550000, "idempotency_key": "settlement-bid"},
    )
    assert bid.status_code == 201

    first = client.post(f"/api/v1/auctions/{ids['auction']}/settle")
    assert first.status_code == 401

    registered = client.post("/api/v1/auth/register", json={
        "email": "auction-admin@example.test",
        "password": "secure123",
        "display_name": "Auction Admin",
    })
    assert registered.status_code == 201
    admin = registered.json()

    with Session(engine) as db:
        admin_role = Role(code="ADMIN", name="Hype2Hand administrator")
        db.add(admin_role)
        db.flush()
        admin_user = db.execute(select(User).where(User.email_normalized == "auction-admin@example.test")).scalar_one()
        db.add(UserRole(user_id=admin_user.id, role_id=admin_role.id))
        auction = db.get(AuctionSession, UUID(ids["auction"]))
        auction.ends_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    headers = {"Authorization": f"Bearer {admin['access_token']}"}
    settled = client.post(f"/api/v1/auctions/{ids['auction']}/settle", headers=headers)
    assert settled.status_code == 200
    assert settled.json()["settled"] is True

    again = client.post(f"/api/v1/auctions/{ids['auction']}/settle", headers=headers)
    assert again.status_code == 200
    assert again.json()["idempotent"] is True

    with Session(engine) as db:
        auction_id = UUID(ids["auction"])
        assert db.execute(select(AuctionOrder).where(AuctionOrder.auction_session_id == auction_id)).scalar_one_or_none() is not None
        assert db.execute(select(PaymentAttempt).where(PaymentAttempt.auction_order_id.is_not(None))).scalar_one_or_none() is not None


def test_sequential_room_requires_deposits_and_refunds_entry_deposit(auction_api):
    client, ids, engine, bidder_headers = auction_api
    now = datetime.now(timezone.utc)

    with Session(engine) as db:
        first_session = db.get(AuctionSession, UUID(ids["auction"]))
        first_listing = db.get(AuctionListing, first_session.listing_id)
        category_id = first_listing.category_id
        seller_profile_id = first_listing.seller_profile_id
        session_ids = [str(first_session.id)]
        for number in (2, 3):
            listing = AuctionListing(
                seller_profile_id=seller_profile_id,
                category_id=category_id,
                title=f"Room lot {number}",
                description="Pre-owned room lot",
                condition_code="used_good",
                status="active",
                moderation_status="approved",
                approved_at=now,
            )
            db.add(listing)
            db.flush()
            session = AuctionSession(
                listing_id=listing.id,
                status="scheduled",
                starting_bid_minor=100000,
                minimum_increment_minor=10000,
                currency_code="VND",
                starts_at=now + timedelta(hours=1),
                ends_at=now + timedelta(hours=2),
                bid_rule_version="room-v1",
                anti_sniping_window_seconds=0,
                anti_sniping_extension_seconds=0,
            )
            db.add(session)
            db.flush()
            session_ids.append(str(session.id))
        db.commit()

    admin_registration = client.post("/api/v1/auth/register", json={
        "email": "room-admin@example.test",
        "password": "secure123",
        "display_name": "Room Admin",
    })
    assert admin_registration.status_code == 201
    with Session(engine) as db:
        role = Role(code="ADMIN", name="Hype2Hand administrator")
        db.add(role)
        db.flush()
        admin = db.execute(select(User).where(User.email_normalized == "room-admin@example.test")).scalar_one()
        db.add(UserRole(user_id=admin.id, role_id=role.id))
        db.commit()

    admin_headers = {"Authorization": f"Bearer {admin_registration.json()['access_token']}"}
    created = client.post("/api/v1/auctions/rooms", headers=admin_headers, json={
        "title": "Friday Collectors Room",
        "auction_session_ids": session_ids,
        "entry_deposit_rate_bps": 500,
        "lot_deposit_rate_bps": 1000,
        "countdown_seconds": 10,
        "callout_interval_seconds": 5,
        "starts_at": (now - timedelta(minutes=1)).isoformat(),
    })
    assert created.status_code == 201, created.text
    room_id = created.json()["room_id"]
    assert created.json()["entry_deposit_minor"] == 35000

    blocked_bid = client.post(f"/api/v1/auctions/{session_ids[0]}/bids", headers=bidder_headers, json={"amount_minor": 550000})
    assert blocked_bid.status_code == 409

    joined = client.post(f"/api/v1/auctions/rooms/{room_id}/join", headers=bidder_headers)
    assert joined.status_code == 200
    assert joined.json()["status"] == "deposit_pending"
    paid_entry = client.post(f"/api/v1/auctions/rooms/{room_id}/entry-deposit/confirm", headers=bidder_headers)
    assert paid_entry.status_code == 200
    with Session(engine) as db:
        room_after_deposit = db.get(AuctionRoom, UUID(room_id))
        assert room_after_deposit.status == "live"
        assert room_after_deposit.current_position == 1
        wallet_after_entry = db.execute(select(UserWallet).where(UserWallet.user_id == UUID(ids["bidder"]))).scalar_one()
        assert wallet_after_entry.balance_minor == 1_965_000
    room_state = client.get(f"/api/v1/auctions/rooms/{room_id}").json()
    assert room_state["current_position"] == 1
    assert room_state["lots"][0]["status"] == "bidding"

    # Room lots must not appear twice on the standalone auction market.
    standalone = client.get("/api/v1/auctions").json()["items"]
    assert not any(item["auction_session_id"] in session_ids for item in standalone)

    # Seeded sessions normally carry a long anti-sniping window. Room lots must
    # still honour the room's 10-15s countdown after a higher bid.
    with Session(engine) as db:
        room_session = db.get(AuctionSession, UUID(session_ids[0]))
        room_session.anti_sniping_window_seconds = 60
        room_session.anti_sniping_extension_seconds = 120
        db.commit()

    bid = client.post(f"/api/v1/auctions/{session_ids[0]}/bids", headers=bidder_headers, json={
        "amount_minor": 550000, "idempotency_key": "room-bid-1",
    })
    assert bid.status_code == 201, bid.text
    with Session(engine) as db:
        room_session = db.get(AuctionSession, UUID(session_ids[0]))
        ends_at = room_session.ends_at
        if ends_at.tzinfo is None:
            ends_at = ends_at.replace(tzinfo=timezone.utc)
        assert ends_at - datetime.now(timezone.utc) <= timedelta(seconds=12)
    with Session(engine) as db:
        session = db.get(AuctionSession, UUID(session_ids[0]))
        lot = db.execute(select(AuctionRoomLot).where(AuctionRoomLot.auction_session_id == session.id)).scalar_one()
        lot.callout_due_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.ends_at = datetime.now(timezone.utc) + timedelta(seconds=30)
        db.commit()
    # A room read must advance a due callout even without the scheduler or an
    # explicit /tick request.
    callout_room = client.get(f"/api/v1/auctions/rooms/{room_id}").json()
    assert callout_room["lots"][0]["callout_count"] == 1
    assert len(callout_room["lots"][0]["callouts"]) == 1

    raised_bid = client.post(f"/api/v1/auctions/{session_ids[0]}/bids", headers=bidder_headers, json={
        "amount_minor": 600000, "idempotency_key": "room-bid-2-after-callout",
    })
    assert raised_bid.status_code == 201, raised_bid.text
    with Session(engine) as db:
        session = db.get(AuctionSession, UUID(session_ids[0]))
        lot = db.execute(select(AuctionRoomLot).where(AuctionRoomLot.auction_session_id == session.id)).scalar_one()
        test_now = datetime.now(timezone.utc)
        highest_bid = db.execute(
            select(Bid).where(Bid.auction_session_id == session.id).order_by(Bid.amount_minor.desc())
        ).scalars().first()
        highest_bid.accepted_at = test_now - timedelta(seconds=6)
        session.starts_at = test_now - timedelta(seconds=20)
        session.ends_at = test_now - timedelta(seconds=1)
        lot.callout_due_at = test_now - timedelta(seconds=6)
        db.commit()

    with Session(engine) as db:
        second_callout = process_auction_room_tick(db, UUID(room_id), test_now)
    assert second_callout is not None
    assert second_callout["event"]["type"] == "callout"
    assert second_callout["event"]["callout_count"] == 2
    with Session(engine) as db:
        ticked = process_auction_room_tick(db, UUID(room_id), test_now + timedelta(seconds=5))
    assert ticked is not None
    assert ticked["event"]["type"] == "lot_won"
    assert ticked["event"]["winning_amount_minor"] == 600000
    assert ticked["event"]["product_deposit_minor"] == 60000
    with Session(engine) as db:
        callouts = db.execute(
            select(AuctionRoomCalloutEvent)
            .where(AuctionRoomCalloutEvent.room_lot_id == UUID(room_state["lots"][0]["room_lot_id"]))
            .order_by(AuctionRoomCalloutEvent.sequence_number)
        ).scalars().all()
        assert [event.callout_count for event in callouts] == [1, 1, 2, 3]
        assert [event.amount_minor for event in callouts] == [500000, 600000, 600000, 600000]

    premature = client.post(f"/api/v1/auctions/{session_ids[1]}/bids", headers=bidder_headers, json={"amount_minor": 100000})
    assert premature.status_code == 409

    confirmed_product_deposit = client.post(
        f"/api/v1/auctions/rooms/{room_id}/lots/1/product-deposit/confirm",
        headers=bidder_headers,
    )
    assert confirmed_product_deposit.status_code == 200
    assert confirmed_product_deposit.json()["next_position"] == 2

    with Session(engine) as db:
        order = db.execute(select(AuctionOrder).where(AuctionOrder.auction_session_id == UUID(session_ids[0]))).scalar_one()
        assert order.deposit_paid_minor == 60000
        payment_attempt = db.execute(select(PaymentAttempt).where(PaymentAttempt.auction_order_id == order.id)).scalar_one()
        assert payment_attempt.amount_minor == 540000

    for position in (2, 3):
        with Session(engine) as db:
            session = db.get(AuctionSession, UUID(session_ids[position - 1]))
            lot = db.execute(select(AuctionRoomLot).where(AuctionRoomLot.auction_session_id == session.id)).scalar_one()
            test_now = datetime.now(timezone.utc)
            session.starts_at = test_now - timedelta(seconds=20)
            session.ends_at = test_now - timedelta(seconds=1)
            lot.callout_due_at = test_now - timedelta(seconds=11)
            db.commit()
        advanced = client.post(f"/api/v1/auctions/rooms/{room_id}/tick", headers=bidder_headers)
        assert advanced.status_code == 200

    final_room = client.get(f"/api/v1/auctions/rooms/{room_id}").json()
    assert final_room["status"] == "completed"
    with Session(engine) as db:
        participant = db.execute(select(AuctionRoomParticipant).where(
            AuctionRoomParticipant.room_id == UUID(room_id),
            AuctionRoomParticipant.user_id == UUID(ids["bidder"]),
        )).scalar_one()
        assert participant.status == "refunded"
        events = db.execute(select(AuctionRoomDepositEvent).where(AuctionRoomDepositEvent.participant_id == participant.id)).scalars().all()
        assert {event.event_type for event in events} == {"entry_deposit", "product_deposit", "entry_refund"}
        wallet_after_refund = db.execute(select(UserWallet).where(UserWallet.user_id == UUID(ids["bidder"]))).scalar_one()
        # 2,000,000 - 35,000 entry deposit - 60,000 product deposit + 35,000 entry refund
        assert wallet_after_refund.balance_minor == 1_940_000
