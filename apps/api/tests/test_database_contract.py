from uuid import uuid4

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401 - register all mapped tables


@pytest.fixture()
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db
    engine.dispose()


def test_schema_has_expected_business_tables(session):
    inspector = inspect(session.bind)
    tables = set(inspector.get_table_names())
    expected = {
        "users", "roles", "user_roles", "seller_profiles", "addresses",
        "policy_acceptances", "auth_sessions", "audit_events", "categories",
        "brands", "blindbox_products", "blindbox_product_images", "blindbox_skus",
        "shop_inventory", "inventory_movements", "inventory_reservations", "carts",
        "cart_items", "shop_orders", "shop_order_items", "auction_listings",
        "listing_images", "listing_reviews", "auction_sessions", "bids",
        "auction_orders", "payment_attempts", "payment_events", "refunds",
        "shipments", "shipment_events", "support_cases", "support_messages",
        "notifications",
    }
    assert expected <= tables


def test_shop_inventory_rejects_negative_and_over_reserved_quantity(session):
    sku = str(uuid4())

    with pytest.raises(IntegrityError):
        session.execute(text(
            "INSERT INTO shop_inventory (sku_id, on_hand_qty, reserved_qty, version, updated_at) "
            "VALUES (:sku, -1, 0, 0, CURRENT_TIMESTAMP)"
        ), {"sku": sku})
        session.commit()

    session.rollback()

    with pytest.raises(IntegrityError):
        session.execute(text(
            "INSERT INTO shop_inventory (sku_id, on_hand_qty, reserved_qty, version, updated_at) "
            "VALUES (:sku, 5, 6, 0, CURRENT_TIMESTAMP)"
        ), {"sku": str(uuid4())})
        session.commit()


def test_payment_attempt_requires_exactly_one_order(session):
    with pytest.raises(IntegrityError):
        session.execute(text(
            "INSERT INTO payment_attempts "
            "(id, attempt_number, provider_code, status, amount_minor, currency_code, "
            "idempotency_key, created_at, updated_at, shop_order_id, auction_order_id) "
            "VALUES (:id, 1, 'SIMULATED', 'created', 1000, 'VND', 'payment-none', "
            "CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL, NULL)"
        ), {"id": str(uuid4())})
        session.commit()


def test_payment_attempt_rejects_both_order_types(session):
    with pytest.raises(IntegrityError):
        session.execute(text(
            "INSERT INTO payment_attempts "
            "(id, attempt_number, provider_code, status, amount_minor, currency_code, "
            "idempotency_key, created_at, updated_at, shop_order_id, auction_order_id) "
            "VALUES (:id, 1, 'SIMULATED', 'created', 1000, 'VND', 'payment-both', "
            "CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, :shop_id, :auction_id)"
        ), {"id": str(uuid4()), "shop_id": str(uuid4()), "auction_id": str(uuid4())})
        session.commit()


def test_roles_are_separate_staff_roles(session):
    inspector = inspect(session.bind)
    role_columns = {column["name"] for column in inspector.get_columns("roles")}
    assert {"id", "code", "name"} <= role_columns
