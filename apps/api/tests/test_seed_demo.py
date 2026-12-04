import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.auction import AuctionListing, AuctionSession
from app.db.models.blindbox import (
    BlindboxProduct,
    BlindboxSku,
    Brand,
    Category,
    ShopInventory,
)
from app.db.models.identity import SellerProfile
from app.db.models.marketplace import RecommerceProduct, RecommerceProductImage
from scripts.seed_demo import CATALOG_DATA, seed_auctions, seed_blindboxes, seed_shopping_products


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
    first_shopping_changes = seed_shopping_products(db)
    db.commit()

    assert first_blindbox_changes >= 200
    assert first_auction_changes >= 20
    assert first_shopping_changes == 20

    second_blindbox_changes = seed_blindboxes(db)
    second_auction_changes = seed_auctions(db)
    second_shopping_changes = seed_shopping_products(db)
    db.commit()

    assert second_blindbox_changes == 0
    assert second_auction_changes == 0
    assert second_shopping_changes == 0

    active_categories = db.execute(select(Category).where(Category.is_active.is_(True))).scalars().all()
    assert len(active_categories) == 10
    expected_slugs = {str(item["slug"]) for item in CATALOG_DATA}
    assert {cat.slug for cat in active_categories} == expected_slugs

    products = db.execute(select(BlindboxProduct).where(BlindboxProduct.status == "active")).scalars().all()
    skus = db.execute(select(BlindboxSku)).scalars().all()
    inventories = db.execute(select(ShopInventory)).scalars().all()
    assert len(products) == 100
    assert len(skus) == 100
    assert len(inventories) == 100

    for category in active_categories:
        per_category = [p for p in products if p.category_id == category.id]
        assert len(per_category) == 10

    for sku in skus:
        assert sku.sku_code.startswith("H2H-REL-")

    for product in products:
        disclosure = product.randomness_disclosure or {}
        for key in ("condition_grade", "sanitization", "upcycled_ratio", "card_set"):
            assert key in disclosure and disclosure[key]

    assert any("Giày Sneaker" in product.title for product in products)

    assert len(db.execute(select(AuctionListing)).scalars().all()) == 10
    assert len(db.execute(select(AuctionSession)).scalars().all()) == 10


def test_seed_creates_active_seller_profile(db):
    seed_auctions(db)
    db.commit()

    seller = db.execute(select(SellerProfile)).scalar_one_or_none()
    assert seller is not None
    assert seller.onboarding_status == "active"


def test_seed_demo_preserves_legacy_fk_and_archives_old_items(db):
    brand = Brand(name="Hype2Hand Originals", slug="hype2hand-originals", is_active=True)
    legacy_cat = Category(name="Đồ chơi & nghệ thuật", slug="toys-art", is_active=True)
    db.add_all([brand, legacy_cat])
    db.flush()

    legacy_product = BlindboxProduct(
        brand_id=brand.id,
        category_id=legacy_cat.id,
        title="Mini Museum Blindbox Vol. 1",
        slug="mini-museum-vol-1-001",
        description="Legacy generic item",
        seal_condition="sealed",
        randomness_type="random",
        duplicates_possible=True,
        status="active",
    )
    db.add(legacy_product)
    db.flush()
    legacy_sku = BlindboxSku(
        product_id=legacy_product.id,
        sku_code="H2H-001-1",
        variant_label="Series 1",
        price_minor=149000,
        currency_code="VND",
        status="active",
    )
    db.add(legacy_sku)
    db.commit()

    changes = seed_blindboxes(db)
    db.commit()
    assert changes > 0

    db.refresh(legacy_cat)
    db.refresh(legacy_product)
    assert legacy_cat.is_active is False
    assert legacy_product.status == "archived"

    active_products = db.execute(select(BlindboxProduct).where(BlindboxProduct.status == "active")).scalars().all()
    assert len(active_products) == 100
    assert seed_blindboxes(db) == 0

def test_seed_shopping_products(db):
    changes = seed_shopping_products(db)
    db.commit()
    assert changes >= 100

    second_round_changes = seed_shopping_products(db)
    db.commit()
    assert second_round_changes == 0

    active_categories = db.execute(select(Category).where(Category.is_active.is_(True))).scalars().all()
    assert len(active_categories) == 10

    products = db.execute(select(BlindboxProduct).where(BlindboxProduct.status == "active")).scalars().all()
    assert len(products) == 100

    for product in products:
        disclosure = product.randomness_disclosure or {}
        for key in ("condition_grade", "sanitization", "upcycled_ratio", "card_set"):
            assert key in disclosure and disclosure[key]

    # Assert that 10 Recommerce products and images are created
    recommerce_products = db.execute(select(RecommerceProduct)).scalars().all()
    recommerce_images = db.execute(select(RecommerceProductImage)).scalars().all()
    assert len(recommerce_products) == 10
    assert len(recommerce_images) == 10
