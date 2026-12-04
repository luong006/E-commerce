from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.blindbox import (
    BlindboxProduct,
    BlindboxSku,
    Brand,
    Category,
    CollectorCardSet,
    CollectorCardTemplate,
    ShopInventory,
)
from app.db.models.identity import User
from app.db.session import get_session
from app.main import app


@pytest.fixture()
def api(tmp_path):
    db_path = tmp_path / "blindbox-mvp.db"
    engine = create_engine(f"sqlite+pysqlite:///{db_path}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)

    with Session(engine) as db:
        brand = Brand(name="H2H Brand", slug="h2h-brand", is_active=True)
        category = Category(name="Blindbox", slug="blindbox", is_active=True)
        db.add_all([brand, category])
        db.flush()

        product = BlindboxProduct(
            brand_id=brand.id,
            category_id=category.id,
            title="Mystery Collector Box",
            slug="mystery-collector-box",
            description="Sealed collector blindbox",
            seal_condition="sealed",
            randomness_type="random",
            duplicates_possible=True,
            randomness_disclosure={"rule": "random variant", "duplicates": True},
            status="active",
            published_at=datetime.now(timezone.utc),
        )
        db.add(product)
        db.flush()

        sku = BlindboxSku(
            product_id=product.id,
            sku_code="H2H-MYSTERY-01",
            variant_label="Series 01",
            price_minor=250000,
            currency_code="VND",
            status="active",
        )
        db.add(sku)
        db.flush()

        inventory = ShopInventory(sku_id=sku.id, on_hand_qty=5, reserved_qty=0, version=0)
        db.add(inventory)

        buyer = User(email_normalized="buyer@example.test", display_name="Buyer")
        db.add(buyer)
        db.commit()
        ids = {"sku": str(sku.id), "buyer": str(buyer.id)}

    def override_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        yield client, ids
    app.dependency_overrides.clear()
    engine.dispose()


def test_blindbox_vertical_slice(api):
    client, ids = api

    registered = client.post("/api/v1/auth/register", json={
        "email": "blindbox-buyer@example.test",
        "password": "secure123",
        "display_name": "Blindbox Buyer",
    })
    assert registered.status_code == 201
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}

    catalog = client.get("/api/v1/blindboxes")
    assert catalog.status_code == 200
    first_item = catalog.json()["items"][0]
    assert first_item["title"] == "Mystery Collector Box"
    assert first_item["category_slug"] == "blindbox"
    assert first_item["category_name"] == "Blindbox"

    cart = client.post("/api/v1/blindboxes/carts")
    assert cart.status_code == 201
    cart_data = cart.json()

    add = client.post(
        f"/api/v1/blindboxes/carts/{cart_data['cart_id']}/items",
        params={"guest_token": cart_data["guest_token"]},
        json={"sku_id": ids["sku"], "quantity": 2},
    )
    assert add.status_code == 200

    checkout = client.post("/api/v1/blindboxes/checkout", headers=headers, json={
        "cart_id": cart_data["cart_id"],
        "guest_token": cart_data["guest_token"],
        "shipping_address": {
            "recipient_name": "Buyer",
            "phone_e164": "+84900000000",
            "address_line": "Test address",
        },
        "shipping_minor": 0,
        "payment_method": "bank_transfer",
    })
    assert checkout.status_code == 200, checkout.text
    checkout_data = checkout.json()
    assert checkout_data["total_minor"] == 530000
    assert checkout_data["shipping_minor"] == 30000
    assert checkout_data["reservation_count"] == 1

    paid = client.post(
        f"/api/v1/blindboxes/payment-attempts/{checkout_data['payment_attempt_id']}/simulate",
        headers=headers,
        json={"result": "success"},
    )
    assert paid.status_code == 200
    assert paid.json()["payment_status"] == "succeeded"

    paid_again = client.post(
        f"/api/v1/blindboxes/payment-attempts/{checkout_data['payment_attempt_id']}/simulate",
        headers=headers,
        json={"result": "success"},
    )
    assert paid_again.status_code == 200
    assert paid_again.json()["idempotent"] is True


def test_cod_confirmation_stays_due_on_delivery(api):
    client, ids = api
    registered = client.post("/api/v1/auth/register", json={
        "email": "cod-buyer@example.test",
        "password": "secure123",
        "display_name": "COD Buyer",
    })
    assert registered.status_code == 201
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}

    cart = client.post("/api/v1/blindboxes/carts").json()
    add = client.post(
        f"/api/v1/blindboxes/carts/{cart['cart_id']}/items",
        params={"guest_token": cart["guest_token"]},
        json={"sku_id": ids["sku"], "quantity": 1},
    )
    assert add.status_code == 200
    checkout = client.post("/api/v1/blindboxes/checkout", headers=headers, json={
        "cart_id": cart["cart_id"],
        "guest_token": cart["guest_token"],
        "shipping_address": {"address_line": "Test address"},
        "shipping_minor": 0,
        "payment_method": "cod",
    })
    assert checkout.status_code == 200, checkout.text
    order_id = checkout.json()["order_id"]

    confirmed = client.post(f"/api/v1/blindboxes/orders/{order_id}/confirm-cod", headers=headers)
    assert confirmed.status_code == 200
    assert confirmed.json()["order_status"] == "confirmed"
    assert confirmed.json()["payment_status"] == "due_on_delivery"

    repeated = client.post(f"/api/v1/blindboxes/orders/{order_id}/confirm-cod", headers=headers)
    assert repeated.status_code == 200
    assert repeated.json()["idempotent"] is True

    simulated_paid = client.post(
        f"/api/v1/blindboxes/payment-attempts/{checkout.json()['payment_attempt_id']}/simulate",
        headers=headers,
        json={"result": "success"},
    )
    assert simulated_paid.status_code == 409


def test_checkout_requires_authenticated_buyer(api):
    client, ids = api
    cart = client.post("/api/v1/blindboxes/carts").json()

    response = client.post("/api/v1/blindboxes/checkout", json={
        "cart_id": cart["cart_id"],
        "guest_token": cart["guest_token"],
        "shipping_address": {"address_line": "Test address"},
        "shipping_minor": 0,
    })
    assert response.status_code == 401


def test_checkout_rejects_quantity_above_available_stock(api):
    client, ids = api

    registered = client.post("/api/v1/auth/register", json={
        "email": "stock-buyer@example.test",
        "password": "secure123",
        "display_name": "Stock Buyer",
    })
    assert registered.status_code == 201
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}

    cart = client.post("/api/v1/blindboxes/carts").json()
    add = client.post(
        f"/api/v1/blindboxes/carts/{cart['cart_id']}/items",
        params={"guest_token": cart["guest_token"]},
        json={"sku_id": ids["sku"], "quantity": 6},
    )
    assert add.status_code == 409


def _seed_card_set(engine, slug: str, name: str, card_title: str, status: str = "active") -> None:
    with Session(engine) as db:
        card_set = CollectorCardSet(
            name=name,
            slug=slug,
            description=f"{name} description",
            total_cards=64,
            status=status,
        )
        db.add(card_set)
        db.flush()
        db.add(
            CollectorCardTemplate(
                card_set_id=card_set.id,
                card_number=1,
                title=card_title,
                wish_message="May mắn bền vững",
                rarity="normal",
                serial_prefix="N",
                weight_permille=100,
            )
        )
        db.commit()


def test_collector_cards_support_lucky_and_yugioh_fallback(tmp_path):
    db_path = tmp_path / "cards.db"
    engine = create_engine(f"sqlite+pysqlite:///{db_path}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)

    with Session(engine) as db:
        brand = Brand(name="H2H Brand", slug="h2h-brand", is_active=True)
        category = Category(name="Trang sức cũ & Tái chế", slug="trang-suc-tai-che", is_active=True)
        db.add_all([brand, category])
        db.flush()
        product = BlindboxProduct(
            brand_id=brand.id,
            category_id=category.id,
            title="Nhẫn Bạc 925 Tái Chế",
            slug="nhan-bac-925-tai-che",
            description="Pre-loved silver ring",
            seal_condition="verified_sealed",
            randomness_type="random",
            duplicates_possible=True,
            status="active",
            published_at=datetime.now(timezone.utc),
        )
        db.add(product)
        db.flush()
        sku = BlindboxSku(
            product_id=product.id,
            sku_code="H2H-REL-001",
            variant_label="Độ mới 94%",
            price_minor=179000,
            currency_code="VND",
            status="active",
        )
        db.add(sku)
        db.flush()
        db.add(ShopInventory(sku_id=sku.id, on_hand_qty=5, reserved_qty=0, version=0))
        db.commit()
        sku_id = str(sku.id)

    def override_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    try:
        with TestClient(app) as client:
            # 1) Fallback to h2h-yugioh-64 when h2h-lucky-64 is absent
            _seed_card_set(engine, "h2h-yugioh-64", "H2H Yu-Gi-Oh Lucky 64", "Dark Magician", status="active")
            res_ygo = client.get("/api/v1/blindboxes/cards/catalog")
            assert res_ygo.status_code == 200
            assert res_ygo.json()["count"] == 1
            assert res_ygo.json()["items"][0]["title"] == "Dark Magician"

            # 2) Prefer h2h-lucky-64 when both are active
            _seed_card_set(engine, "h2h-lucky-64", "H2H Lucky 64", "Mầm Bình Yên", status="active")
            res_lucky = client.get("/api/v1/blindboxes/cards/catalog")
            assert res_lucky.status_code == 200
            assert res_lucky.json()["count"] == 1
            assert res_lucky.json()["items"][0]["title"] == "Mầm Bình Yên"

            # 3) Checkout + simulated payment allocates card from active set
            reg = client.post("/api/v1/auth/register", json={
                "email": "card-buyer@example.test",
                "password": "secure123",
                "display_name": "Card Buyer",
            })
            assert reg.status_code == 201
            headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
            cart = client.post("/api/v1/blindboxes/carts").json()
            client.post(
                f"/api/v1/blindboxes/carts/{cart['cart_id']}/items",
                params={"guest_token": cart["guest_token"]},
                json={"sku_id": sku_id, "quantity": 1},
            )
            checkout = client.post("/api/v1/blindboxes/checkout", headers=headers, json={
                "cart_id": cart["cart_id"],
                "guest_token": cart["guest_token"],
                "shipping_address": {"recipient_name": "Card Buyer", "address_line": "HCM"},
                "payment_method": "bank_transfer",
            })
            assert checkout.status_code == 200
            paid = client.post(
                f"/api/v1/blindboxes/payment-attempts/{checkout.json()['payment_attempt_id']}/simulate",
                headers=headers,
                json={"result": "success"},
            )
            assert paid.status_code == 200
            collection = client.get("/api/v1/blindboxes/cards/collection", headers=headers)
            assert collection.status_code == 200
            assert collection.json()["count"] == 1
            assert collection.json()["items"][0]["title"] == "Mầm Bình Yên"
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
