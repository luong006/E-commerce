from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.auction import AuctionListing, AuctionSession
from app.db.models.blindbox import Category
from app.db.models.identity import SellerProfile, User
from app.db.session import get_session
from app.main import app


@pytest.fixture()
def auction_api(tmp_path):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'auction-mvp.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)

    now = datetime.now(timezone.utc)
    with Session(engine) as db:
        bidder = User(email_normalized="bidder@example.test", display_name="Bidder", account_status="active")
        seller_user = User(email_normalized="seller@example.test", display_name="Seller", account_status="active")
        db.add_all([bidder, seller_user])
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
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        yield client, ids
    app.dependency_overrides.clear()
    engine.dispose()


def test_auction_list_and_detail(auction_api):
    client, ids = auction_api

    listed = client.get("/api/v1/auctions")
    assert listed.status_code == 200
    assert listed.json()["items"][0]["title"] == "Demo collectible console"

    detail = client.get(f"/api/v1/auctions/{ids['auction']}")
    assert detail.status_code == 200
    assert detail.json()["minimum_bid_minor"] == 500000


def test_bid_below_minimum_is_rejected(auction_api):
    client, ids = auction_api

    response = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        json={"bidder_user_id": ids["bidder"], "amount_minor": 499999},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["minimum_bid_minor"] == 500000


def test_bid_acceptance_and_idempotency(auction_api):
    client, ids = auction_api

    first = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        json={
            "bidder_user_id": ids["bidder"],
            "amount_minor": 550000,
            "idempotency_key": "demo-bid-1",
        },
    )
    assert first.status_code == 201
    assert first.json()["accepted"] is True

    second = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        json={
            "bidder_user_id": ids["bidder"],
            "amount_minor": 550000,
            "idempotency_key": "demo-bid-1",
        },
    )
    assert second.status_code == 201
    assert second.json()["idempotent"] is True

    too_low = client.post(
        f"/api/v1/auctions/{ids['auction']}/bids",
        json={"bidder_user_id": ids["bidder"], "amount_minor": 500000},
    )
    assert too_low.status_code == 422
    assert too_low.json()["detail"]["minimum_bid_minor"] == 600000
