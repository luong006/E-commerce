import os

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.auction import AuctionListing, AuctionSession
from app.db.models.blindbox import BlindboxProduct, BlindboxSku, ShopInventory
from app.db.models.identity import SellerProfile
from scripts.seed_demo import seed_auctions, seed_blindboxes


@pytest.fixture()
def db(tmp_path):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'seed.db'}")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_seed_demo_is_idempotent(db):
    first_blindbox_changes = seed_blindboxes(db)
    first_auction_changes = seed_auctions(db)
    db.commit()

    assert first_blindbox_changes >= 4
    assert first_auction_changes >= 4

    second_blindbox_changes = seed_blindboxes(db)
    second_auction_changes = seed_auctions(db)
    db.commit()

    assert second_blindbox_changes == 0
    assert second_auction_changes == 0

    assert len(db.execute(select(BlindboxProduct)).scalars().all()) == 100
    assert len(db.execute(select(BlindboxSku)).scalars().all()) == 100
    assert len(db.execute(select(ShopInventory)).scalars().all()) == 100
    assert len(db.execute(select(AuctionListing)).scalars().all()) == 2
    assert len(db.execute(select(AuctionSession)).scalars().all()) == 2


def test_seed_creates_active_seller_profile(db):
    seed_auctions(db)
    db.commit()

    seller = db.execute(select(SellerProfile)).scalar_one_or_none()
    assert seller is not None
    assert seller.onboarding_status == "active"
