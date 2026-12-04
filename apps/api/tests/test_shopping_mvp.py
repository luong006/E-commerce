from datetime import datetime, timezone
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.blindbox import Category
from app.db.models.identity import SellerProfile, User
from app.db.models.marketplace import RecommerceOrder, RecommerceProduct, RecommerceProductImage, RecommerceReview
from app.db.session import get_session
from app.main import app


@pytest.fixture()
def shopping_api(tmp_path):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'shopping-mvp.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        seller_user = User(email_normalized="used-seller@example.test", display_name="Used Seller")
        category = Category(name="Quần áo", slug="clothes", is_active=True)
        db.add_all([seller_user, category])
        db.flush()
        seller = SellerProfile(user_id=seller_user.id, seller_name="Second Life Studio", onboarding_status="active")
        db.add(seller)
        db.flush()
        product = RecommerceProduct(
            seller_profile_id=seller.id,
            category_id=category.id,
            title="Áo khoác denim tái chế",
            slug="ao-khoac-denim-tai-che",
            description="Áo denim đã qua sử dụng, được kiểm tra và làm sạch.",
            condition_code="used_good",
            defects_disclosure="Xước nhẹ ở cúc tay áo.",
            included_items="Áo khoác",
            price_minor=250000,
            stock_quantity=3,
            reserved_quantity=0,
            status="active",
            published_at=datetime.now(timezone.utc),
        )
        db.add(product)
        db.flush()
        db.add(RecommerceProductImage(product_id=product.id, image_url="https://example.test/denim.jpg", alt_text="Áo denim", sort_order=0))
        db.commit()
        product_id = str(product.id)

    def override_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        registered = client.post("/api/v1/auth/register", json={
            "email": "shopping-buyer@example.test",
            "password": "secure123",
            "display_name": "Shopping Buyer",
        })
        assert registered.status_code == 201
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
        yield client, engine, product_id, headers
    app.dependency_overrides.clear()
    engine.dispose()


def test_shopping_catalog_cart_checkout_and_verified_review(shopping_api):
    client, engine, product_id, headers = shopping_api
    listing = client.get("/api/v1/shopping/products", params={"category": "clothes"})
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["images"][0]["url"].endswith("denim.jpg")

    details = client.get(f"/api/v1/shopping/products/{product_id}")
    assert details.status_code == 200
    assert details.json()["rating_average"] == 0

    unauthenticated_review = client.post(f"/api/v1/shopping/products/{product_id}/reviews", json={"stars": 5, "comment": "Đẹp"})
    assert unauthenticated_review.status_code == 401

    cart = client.post("/api/v1/blindboxes/carts").json()
    added = client.post("/api/v1/shopping/cart/items", json={
        "cart_id": cart["cart_id"], "guest_token": cart["guest_token"],
        "product_id": product_id, "quantity": 2,
    })
    assert added.status_code == 201
    checkout = client.post("/api/v1/shopping/checkout", headers=headers, json={
        "cart_id": cart["cart_id"], "guest_token": cart["guest_token"],
        "shipping_address": {"recipient_name": "Buyer", "address_line": "Test address"},
        "shipping_minor": 30000, "payment_method": "bank_transfer",
    })
    assert checkout.status_code == 201, checkout.text
    assert checkout.json()["total_minor"] == 530000

    confirmed = client.post(f"/api/v1/shopping/orders/{checkout.json()['order_id']}/confirm", headers=headers)
    assert confirmed.status_code == 200
    assert confirmed.json()["payment_status"] == "paid"

    review = client.post(f"/api/v1/shopping/products/{product_id}/reviews", headers=headers, json={
        "stars": 5, "comment": "Sản phẩm đúng mô tả, đóng gói cẩn thận.",
    })
    assert review.status_code == 201, review.text
    filtered_reviews = client.get(f"/api/v1/shopping/products/{product_id}/reviews", params={"stars": 5})
    assert filtered_reviews.status_code == 200
    assert filtered_reviews.json()["count"] == 1
    assert filtered_reviews.json()["filtered_count"] == 1
    assert filtered_reviews.json()["items"][0]["stars"] == 5
    duplicate = client.post(f"/api/v1/shopping/products/{product_id}/reviews", headers=headers, json={
        "stars": 4, "comment": "Đánh giá lần hai",
    })
    assert duplicate.status_code == 409

    with Session(engine) as db:
        product = db.get(RecommerceProduct, UUID(product_id))
        order = db.execute(select(RecommerceOrder)).scalar_one()
        assert product.stock_quantity == 1
        assert product.reserved_quantity == 0
        assert order.payment_status == "paid"
        assert db.execute(select(RecommerceReview)).scalars().one().stars == 5


def test_cod_order_is_not_marked_paid_at_checkout_confirmation(shopping_api):
    client, engine, product_id, headers = shopping_api
    cart = client.post("/api/v1/blindboxes/carts").json()
    client.post("/api/v1/shopping/cart/items", json={
        "cart_id": cart["cart_id"], "guest_token": cart["guest_token"],
        "product_id": product_id, "quantity": 1,
    })
    checkout = client.post("/api/v1/shopping/checkout", headers=headers, json={
        "cart_id": cart["cart_id"], "guest_token": cart["guest_token"],
        "shipping_address": {"address_line": "Test address"},
        "payment_method": "cod",
    })
    assert checkout.status_code == 201
    result = client.post(f"/api/v1/shopping/orders/{checkout.json()['order_id']}/confirm", headers=headers)
    assert result.status_code == 200
    assert result.json()["payment_status"] == "due_on_delivery"

    review_before_delivery = client.post(
        f"/api/v1/shopping/products/{product_id}/reviews",
        headers=headers,
        json={"stars": 5, "comment": "Đơn COD chưa giao hàng"},
    )
    assert review_before_delivery.status_code == 403


def test_catalog_sort_contract(shopping_api):
    client, engine, product_id, headers = shopping_api
    with Session(engine) as db:
        first = db.get(RecommerceProduct, UUID(product_id))
        second = RecommerceProduct(
            seller_profile_id=first.seller_profile_id,
            category_id=first.category_id,
            title="Áo khoác giá cao hơn",
            slug="ao-khoac-gia-cao-hon-sort-test",
            description="Sản phẩm kiểm tra sort.",
            condition_code="used_good",
            price_minor=500000,
            stock_quantity=1,
            reserved_quantity=0,
            status="active",
            published_at=datetime.now(timezone.utc),
        )
        db.add(second)
        db.commit()
        second_id = str(second.id)

    ascending = client.get("/api/v1/shopping/products", params={"sort": "price_asc"})
    assert ascending.status_code == 200
    assert [item["id"] for item in ascending.json()["items"]] == [product_id, second_id]

    descending = client.get("/api/v1/shopping/products", params={"sort": "price_desc"})
    assert descending.status_code == 200
    assert [item["id"] for item in descending.json()["items"]] == [second_id, product_id]

    invalid_sort = client.get("/api/v1/shopping/products", params={"sort": "sales_fake"})
    assert invalid_sort.status_code == 422


def test_checkout_only_consumes_selected_cart_products(shopping_api):
    client, engine, product_id, headers = shopping_api
    with Session(engine) as db:
        first_product = db.get(RecommerceProduct, UUID(product_id))
        second_product = RecommerceProduct(
            seller_profile_id=first_product.seller_profile_id,
            category_id=first_product.category_id,
            title="Túi vải tái chế",
            slug="tui-vai-tai-che-selected-checkout",
            description="Túi từ vải tái sử dụng.",
            condition_code="upcycled",
            price_minor=120000,
            stock_quantity=2,
            reserved_quantity=0,
            status="active",
            published_at=datetime.now(timezone.utc),
        )
        db.add(second_product)
        db.commit()
        second_product_id = str(second_product.id)

    cart = client.post("/api/v1/blindboxes/carts").json()
    for selected_product_id in (product_id, second_product_id):
        added = client.post("/api/v1/shopping/cart/items", json={
            "cart_id": cart["cart_id"], "guest_token": cart["guest_token"],
            "product_id": selected_product_id, "quantity": 1,
        })
        assert added.status_code == 201

    checkout = client.post("/api/v1/shopping/checkout", headers=headers, json={
        "cart_id": cart["cart_id"],
        "guest_token": cart["guest_token"],
        "shipping_address": {"address_line": "Test address"},
        "shipping_minor": 0,
        "payment_method": "cod",
        "selected_product_ids": [product_id],
    })
    assert checkout.status_code == 201, checkout.text
    assert checkout.json()["subtotal_minor"] == 250000
    assert checkout.json()["shipping_minor"] == 30000
    assert checkout.json()["total_minor"] == 280000

    remaining = client.get("/api/v1/shopping/cart", params={
        "cart_id": cart["cart_id"], "guest_token": cart["guest_token"],
    })
    assert remaining.status_code == 200
    assert remaining.json()["count"] == 1
    assert remaining.json()["items"][0]["product"]["id"] == second_product_id
