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
from app.db.models.identity import Role, SellerProfile, UserRole
from app.db.models.marketplace import (
    AuctionRoom,
    AuctionRoomLot,
    RecommerceProduct,
    RecommerceProductImage,
)
from app.db.models.storefront import JournalPost, JournalPostLike, JournalSubscription
from scripts.seed_demo import (
    CATALOG_DATA,
    seed_auction_rooms,
    seed_auctions,
    seed_blindboxes,
    seed_journal,
    seed_journal_engagement,
    seed_shopping_products,
    seed_staff_accounts,
)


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
    first_room_changes = seed_auction_rooms(db)
    db.commit()

    assert first_blindbox_changes >= 5
    assert first_auction_changes >= 200
    assert first_shopping_changes >= 200
    assert first_room_changes == 5

    second_blindbox_changes = seed_blindboxes(db)
    second_auction_changes = seed_auctions(db)
    second_shopping_changes = seed_shopping_products(db)
    second_room_changes = seed_auction_rooms(db)
    db.commit()

    assert second_blindbox_changes == 0
    assert second_auction_changes == 0
    assert second_shopping_changes == 0
    assert second_room_changes == 0

    active_categories = db.execute(select(Category).where(Category.is_active.is_(True))).scalars().all()
    assert len(active_categories) == 10
    expected_slugs = {str(item["slug"]) for item in CATALOG_DATA}
    assert {cat.slug for cat in active_categories} == expected_slugs

    products = db.execute(select(BlindboxProduct).where(BlindboxProduct.status == "active")).scalars().all()
    skus = db.execute(select(BlindboxSku)).scalars().all()
    inventories = db.execute(select(ShopInventory)).scalars().all()
    assert len(products) == 5
    assert len(skus) == 7
    assert len(inventories) == 7

    # Each box is a themed set of *different* 2hand product groups, not four
    # condition grades of the same product.
    for product in products:
        disclosure = product.randomness_disclosure or {}
        for key in ("item_condition", "sanitization", "upcycled_ratio", "card_set", "value_range_minor", "contents", "gallery"):
            assert key in disclosure and disclosure[key]
        contents = disclosure["contents"]
        assert len(contents) >= 3
        assert sum(int(item["percent"]) for item in contents) == 100
        assert all("Phân hạng" not in str(item["label"]) for item in contents)
        assert len({str(item["label"]) for item in contents}) == len(contents)

    for sku in skus:
        assert sku.sku_code.startswith("H2H-CUR-")

    assert any("Sneaker" in product.title for product in products)
    assert {product.title for product in products} == {
        "Streetwear & Vintage",
        "Công nghệ Retro",
        "Sưu tầm Độc bản",
        "Sneaker Cổ Điển",
        "Công nghệ Hiện đại",
    }

    assert len(db.execute(select(AuctionListing)).scalars().all()) == 200
    assert len(db.execute(select(AuctionSession)).scalars().all()) == 200

    rooms = db.execute(select(AuctionRoom)).scalars().all()
    assert len(rooms) == 5
    assert all(room.status == "scheduled" for room in rooms)
    assert all(room.countdown_seconds == 15 for room in rooms)
    assert all(room.callout_interval_seconds == 5 for room in rooms)
    assert all(room.entry_deposit_rate_bps == 500 for room in rooms)
    assert len(db.execute(select(AuctionRoomLot)).scalars().all()) == 20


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
    assert len(active_products) == 5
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
    assert len(products) == 5

    for product in products:
        disclosure = product.randomness_disclosure or {}
        for key in ("item_condition", "sanitization", "upcycled_ratio", "card_set"):
            assert key in disclosure and disclosure[key]

    # Assert 200 products across the shopping categories with three gallery images each.
    recommerce_products = db.execute(select(RecommerceProduct)).scalars().all()
    recommerce_images = db.execute(select(RecommerceProductImage)).scalars().all()
    assert len(recommerce_products) == 200
    assert len(recommerce_images) == 600
    assert len({product.seller_profile_id for product in recommerce_products}) == 3
    products_by_category = {}
    for product in recommerce_products:
        products_by_category[product.category_id] = products_by_category.get(product.category_id, 0) + 1
        gallery = db.execute(select(RecommerceProductImage).where(RecommerceProductImage.product_id == product.id)).scalars().all()
        assert len(gallery) == 3
    assert set(products_by_category.values()) == {20}


def test_journal_engagement_and_staff_seed_are_idempotent(db):
    seed_journal(db)
    db.commit()

    first_engagement = seed_journal_engagement(db)
    db.commit()
    assert first_engagement >= 30

    assert seed_journal_engagement(db) == 0
    db.commit()

    posts = db.execute(select(JournalPost)).scalars().all()
    assert len(posts) == 5
    assert all((post.view_count or 0) >= 5 for post in posts)
    assert len(db.execute(select(JournalPostLike)).scalars().all()) == 25
    assert len(db.execute(select(JournalSubscription)).scalars().all()) == 5

    first_staff = seed_staff_accounts(db)
    db.commit()
    assert first_staff >= 3
    assert seed_staff_accounts(db) == 0
    db.commit()

    roles = {role.code for role in db.execute(select(Role)).scalars().all()}
    assert {"ADMIN", "SHOP_OPERATOR", "MODERATOR"} <= roles
    assert len(db.execute(select(UserRole)).scalars().all()) == 3
