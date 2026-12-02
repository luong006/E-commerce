from __future__ import annotations

import os
import sys
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.db.models  # noqa: F401
from app.db.models.auction import AuctionListing, AuctionSession
from app.db.models.blindbox import (
    BlindboxProduct,
    BlindboxSku,
    Brand,
    Category,
    ShopInventory,
)
from app.db.models.identity import SellerProfile, User
from app.db.session import get_engine


def upsert_category(db: Session, name: str, slug: str) -> Category:
    category = db.execute(select(Category).where(Category.slug == slug)).scalar_one_or_none()
    if category is None:
        category = Category(name=name, slug=slug, is_active=True)
        db.add(category)
        db.flush()
    return category


def upsert_brand(db: Session, name: str, slug: str) -> Brand:
    brand = db.execute(select(Brand).where(Brand.slug == slug)).scalar_one_or_none()
    if brand is None:
        brand = Brand(name=name, slug=slug, is_active=True)
        db.add(brand)
        db.flush()
    return brand


def upsert_user(db: Session, email: str, display_name: str) -> User:
    user = db.execute(select(User).where(User.email_normalized == email)).scalar_one_or_none()
    if user is None:
        user = User(email_normalized=email, email_display=email, display_name=display_name, account_status="active")
        db.add(user)
        db.flush()
    return user


def seed_blindboxes(db: Session) -> int:
    blindbox_category = upsert_category(db, "Blindbox", "blindbox")
    brand = upsert_brand(db, "Hype2Hand Originals", "hype2hand-originals")

    demo_products = [
        {
            "title": "Midnight Collection Blindbox",
            "slug": "midnight-collection-blindbox",
            "description": "Hộp sưu tầm niêm phong ngẫu nhiên thuộc bộ Midnight Collection.",
            "series_name": "Midnight",
            "seal_condition": "sealed",
            "randomness_type": "random",
            "duplicates_possible": True,
            "price_minor": 249000,
            "sku_code": "DEMO-MIDNIGHT-01",
            "stock": 12,
        },
        {
            "title": "Spring Garden Blindbox",
            "slug": "spring-garden-blindbox",
            "description": "Blindbox chủ đề vườn xuân, nguyên seal và nhiều biểu cảm ngẫu nhiên.",
            "series_name": "Spring Garden",
            "seal_condition": "sealed",
            "randomness_type": "random",
            "duplicates_possible": True,
            "price_minor": 189000,
            "sku_code": "DEMO-SPRING-01",
            "stock": 8,
        },
    ]

    count = 0
    for item in demo_products:
        product = db.execute(select(BlindboxProduct).where(BlindboxProduct.slug == item["slug"])).scalar_one_or_none()
        if product is None:
            product = BlindboxProduct(
                brand_id=brand.id,
                category_id=blindbox_category.id,
                title=item["title"],
                slug=item["slug"],
                description=item["description"],
                series_name=item["series_name"],
                seal_condition=item["seal_condition"],
                randomness_type=item["randomness_type"],
                duplicates_possible=item["duplicates_possible"],
                randomness_disclosure={
                    "rule": "random variant",
                    "duplicates_possible": item["duplicates_possible"],
                    "demo": True,
                },
                status="active",
                published_at=datetime.now(timezone.utc),
            )
            db.add(product)
            db.flush()
            count += 1

        sku = db.execute(select(BlindboxSku).where(BlindboxSku.sku_code == item["sku_code"])).scalar_one_or_none()
        if sku is None:
            sku = BlindboxSku(
                product_id=product.id,
                sku_code=item["sku_code"],
                variant_label="Standard edition",
                price_minor=item["price_minor"],
                currency_code="VND",
                status="active",
            )
            db.add(sku)
            db.flush()
            inventory = ShopInventory(sku_id=sku.id, on_hand_qty=item["stock"], reserved_qty=0, version=0)
            db.add(inventory)
            count += 1
        elif db.get(ShopInventory, sku.id) is None:
            db.add(ShopInventory(sku_id=sku.id, on_hand_qty=item["stock"], reserved_qty=0, version=0))
            count += 1

    return count


def seed_auctions(db: Session) -> int:
    auction_category = upsert_category(db, "Đồ sưu tầm", "pre-loved-collectibles")
    seller_user = upsert_user(db, "demo.seller@example.test", "Demo C2C Seller")

    seller_profile = db.execute(
        select(SellerProfile).where(SellerProfile.user_id == seller_user.id)
    ).scalar_one_or_none()
    if seller_profile is None:
        seller_profile = SellerProfile(
            user_id=seller_user.id,
            seller_name="H2H Demo Seller",
            onboarding_status="active",
            contact_preferences="demo only",
        )
        db.add(seller_profile)
        db.flush()

    now = datetime.now(timezone.utc)
    listings = [
        {
            "title": "Demo retro handheld console",
            "description": "Máy chơi game cầm tay retro đã qua sử dụng, kèm dock và sách hướng dẫn.",
            "condition_code": "used_good",
            "defects_disclosure": "Trầy nhẹ ở cạnh ngoài; màn hình không có điểm chết.",
            "included_items": "Máy, dock, dây sạc",
            "slug": "demo-retro-handheld-console",
            "starting_bid_minor": 500000,
            "increment_minor": 50000,
            "starts_at": now - timedelta(hours=2),
            "ends_at": now + timedelta(days=2),
        },
        {
            "title": "Demo collectible camera",
            "description": "Máy ảnh phim sưu tầm đã qua sử dụng, chưa kiểm tra độ chính xác ống kính.",
            "condition_code": "used_fair",
            "defects_disclosure": "Có dấu bẩn ngoài thân và chưa kiểm tra film counter.",
            "included_items": "Thân máy, dây đeo",
            "slug": "demo-collectible-camera",
            "starting_bid_minor": 300000,
            "increment_minor": 30000,
            "starts_at": now + timedelta(hours=1),
            "ends_at": now + timedelta(days=3),
        },
    ]

    count = 0
    for item in listings:
        listing = db.execute(
            select(AuctionListing).where(AuctionListing.title == item["title"])
        ).scalar_one_or_none()
        if listing is None:
            listing = AuctionListing(
                seller_profile_id=seller_profile.id,
                category_id=auction_category.id,
                title=item["title"],
                description=item["description"],
                condition_code=item["condition_code"],
                defects_disclosure=item["defects_disclosure"],
                included_items=item["included_items"],
                status="active",
                moderation_status="approved",
                approved_at=now,
            )
            db.add(listing)
            db.flush()
            count += 1

        session = db.execute(
            select(AuctionSession).where(AuctionSession.listing_id == listing.id)
        ).scalar_one_or_none()
        if session is None:
            status = "live" if item["starts_at"] <= now < item["ends_at"] else "scheduled"
            db.add(AuctionSession(
                listing_id=listing.id,
                status=status,
                starting_bid_minor=item["starting_bid_minor"],
                minimum_increment_minor=item["increment_minor"],
                currency_code="VND",
                starts_at=item["starts_at"],
                ends_at=item["ends_at"],
                bid_rule_version="demo-v1",
                anti_sniping_window_seconds=0,
                anti_sniping_extension_seconds=0,
            ))
            count += 1

    return count


def main() -> None:
    engine = get_engine()
    with Session(engine) as db:
        blindbox_count = seed_blindboxes(db)
        auction_count = seed_auctions(db)
        db.commit()
    print(f"demo seed complete: blindbox_changes={blindbox_count}, auction_changes={auction_count}")


if __name__ == "__main__":
    main()
