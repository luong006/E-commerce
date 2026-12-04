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
    brand = upsert_brand(db, "Hype2Hand Originals", "hype2hand-originals")

    categories = {
        "Đồ chơi & nghệ thuật": ("toys-art", "Toys & Art"),
        "Thời trang & phụ kiện": ("fashion-accessories", "Fashion"),
        "Nhân vật & anime": ("anime-characters", "Anime"),
        "Game & công nghệ": ("gaming-tech", "Gaming"),
        "Nội thất & decor": ("home-decor", "Decor"),
        "Thú cưng": ("pets", "Pets"),
        "Ẩm thực & đồ uống": ("food-drinks", "Food & Drink"),
        "Thiên nhiên & động vật": ("nature-animals", "Nature"),
        "Du lịch & văn hóa": ("travel-culture", "Travel"),
        "Kỉ niệm & phong thủy": ("souvenir-luck", "Lucky Souvenir"),
    }

    category_objects = {}
    for name, (slug, series_prefix) in categories.items():
        category_objects[name] = upsert_category(db, name, slug)

    count = 0
    series_names = {
        "Đồ chơi & nghệ thuật": ["Mini Museum", "Paper World", "Clay Friends", "Little Creators", "Pop Sculpture", "Dream Studio", "Color Lab", "Happy Workshop", "Tiny Gallery", "Art After School"],
        "Thời trang & phụ kiện": ["Street Charm", "Pastel Closet", "Sneaker Story", "Silk Moment", "Capsule Style", "Urban Pearl", "Denim Diary", "Weekend Muse", "Soft Power", "Gem Collection"],
        "Nhân vật & anime": ["Hero Academy", "Moon Heroes", "Pixel Spirit", "Starlight Squad", "Magical Desk", "Ninja Journey", "Robot Rangers", "Cosmic Anime", "Forest Guardians", "Dream Character"],
        "Game & công nghệ": ["Pixel Quest", "Arcade Box", "Cyber Pet", "Retro Console", "Lucky Gamer", "Future Gadget", "Cloud Adventure", "Digital Companion", "Boss Fight", "Achievement Club"],
        "Nội thất & decor": ["Cozy Corner", "Mini Interior", "A Little Calm", "Green Room", "Soft Light", "Tea House", "Moon Desk", "Garden Shelf", "Nordic Nook", "Dream Apartment"],
        "Thú cưng": ["Pet Café", "Fluffy Friend", "Cat Naptime", "Puppy Day", "Tiny Zoo", "Animal Hug", "Paw Studio", "Kitten Garden", "Good Doggy", "Pet Parade"],
        "Ẩm thực & đồ uống": ["Sweet Market", "Tea Time", "Bánh Ngọt", "Coffee Corner", "Fruit Picnic", "Night Snack", "Bakery Club", "Soda Pop", "Brunch Table", "Dessert Garden"],
        "Thiên nhiên & động vật": ["Wild Meadow", "Ocean Friends", "Forest Tale", "Butterfly Garden", "Little Safari", "Bird Song", "Mountain Air", "Coral World", "Dinosaur Discovery", "Bloom & Leaf"],
        "Du lịch & văn hóa": ["Vietnam Memory", "Weekend Railway", "World Corner", "Temple Lantern", "Seaside Trip", "Old Town", "Passport Dreams", "City Walk", "Festival Story", "Night Market"],
        "Kỉ niệm & phong thủy": ["Lucky Charm", "Tài Lộc", "Good Fortune", "Zen Moment", "Prosperity Box", "Wish Crystal", "Golden Hour", "Guardian Charm", "Happy Energy", "May Mắn Mỗi Ngày"],
    }

    product_number = 0
    for category_name, series_list in series_names.items():
        category = category_objects[category_name]
        for local_index, series_name in enumerate(series_list, start=1):
            product_number += 1
            edition = ((product_number - 1) % 4) + 1
            title = f"{series_name} Blindbox Vol. {edition}"
            slug = f"{series_name.lower().replace(' ', '-').replace('&', 'and').replace('/', '-')}-vol-{edition}-{product_number:03d}"
            price_minor = 149000 + ((product_number * 13700) % 6) * 10000
            stock = 8 + (product_number % 13)

            product = db.execute(select(BlindboxProduct).where(BlindboxProduct.slug == slug)).scalar_one_or_none()
            if product is None:
                product = BlindboxProduct(
                    brand_id=brand.id,
                    category_id=category.id,
                    title=title,
                    slug=slug,
                    description=f"Blindbox {series_name} nguyên seal, thiết kế ngẫu nhiên, chi tiết bề mặt và vật liệu được tuyển chọn cho người sưu tầm.",
                    series_name=series_name,
                    seal_condition="sealed",
                    randomness_type="random",
                    duplicates_possible=True,
                    randomness_disclosure={
                        "rule": "random variant",
                        "duplicates_possible": True,
                        "allocation": "server-side",
                        "card_set": "Lucky 64",
                    },
                    status="active",
                    published_at=datetime.now(timezone.utc),
                )
                db.add(product)
                db.flush()
                count += 1

            sku_code = f"H2H-{product_number:03d}-{edition}"
            sku = db.execute(select(BlindboxSku).where(BlindboxSku.sku_code == sku_code)).scalar_one_or_none()
            if sku is None:
                sku = BlindboxSku(
                    product_id=product.id,
                    sku_code=sku_code,
                    variant_label=f"Series {edition} · ngẫu nhiên",
                    price_minor=price_minor,
                    currency_code="VND",
                    status="active",
                )
                db.add(sku)
                db.flush()
                db.add(ShopInventory(sku_id=sku.id, on_hand_qty=stock, reserved_qty=0, version=0))
                count += 1
            elif db.get(ShopInventory, sku.id) is None:
                db.add(ShopInventory(sku_id=sku.id, on_hand_qty=stock, reserved_qty=0, version=0))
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
