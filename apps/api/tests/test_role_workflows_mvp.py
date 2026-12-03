import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from uuid import UUID

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.blindbox import Brand, Category, BlindboxProduct, BlindboxSku, ShopInventory
from app.db.models.identity import Role, SellerProfile, User, UserRole
from app.db.session import get_session
from app.main import app


@pytest.fixture()
def workflow_api(tmp_path):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'workflow.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)

    def override_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        yield client, engine
    app.dependency_overrides.clear()
    engine.dispose()


def register(client, email, name):
    response = client.post("/api/v1/auth/register", json={
        "email": email,
        "password": "secure123",
        "display_name": name,
    })
    assert response.status_code == 201
    return response.json()


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_seller_pending_listing_and_moderator_review(workflow_api):
    client, engine = workflow_api
    seller = register(client, "seller-workflow@example.test", "Workflow Seller")
    moderator = register(client, "moderator-workflow@example.test", "Workflow Moderator")

    pending = client.post("/api/v1/seller/onboarding", headers=auth(seller["access_token"]), json={
        "seller_name": "Workflow Seller",
        "contact_preferences": "demo",
    })
    assert pending.status_code == 200

    with Session(engine) as db:
        role = Role(code="MODERATOR", name="Marketplace moderator")
        db.add(role)
        db.flush()
        category = Category(name="Collectibles", slug="workflow-collectibles", is_active=True)
        db.add(category)
        db.flush()
        category_id = str(category.id)

        profile = db.execute(select(SellerProfile).where(SellerProfile.user_id == UUID(seller["user_id"]))).scalar_one()
        profile.onboarding_status = "active"

        moderator_user = db.execute(select(User).where(User.email_normalized == "moderator-workflow@example.test")).scalar_one()
        db.add(UserRole(user_id=moderator_user.id, role_id=role.id))
        db.commit()

    listing = client.post("/api/v1/seller/listings", headers=auth(seller["access_token"]), json={
        "category_id": category_id,
        "title": "Workflow collectible",
        "description": "A collectible with honest condition disclosure.",
        "condition_code": "used_good",
        "defects_disclosure": "Minor scratch",
    })
    assert listing.status_code == 200

    review = client.post(
        f"/api/v1/moderation/listings/{listing.json()['listing_id']}/review",
        headers=auth(moderator["access_token"]),
        json={"decision": "approved", "reason": "Description and condition are complete"},
    )
    assert review.status_code == 200


def test_shop_operator_inventory_adjust_is_role_checked(workflow_api):
    client, engine = workflow_api
    buyer = register(client, "buyer-workflow@example.test", "Workflow Buyer")
    operator = register(client, "operator-workflow@example.test", "Workflow Operator")

    with Session(engine) as db:
        role = Role(code="SHOP_OPERATOR", name="Blindbox shop operator")
        db.add(role)
        db.flush()

        operator_user = db.execute(select(User).where(User.email_normalized == "operator-workflow@example.test")).scalar_one()
        db.add(UserRole(user_id=operator_user.id, role_id=role.id))

        brand = Brand(name="Workflow Brand", slug="workflow-brand", is_active=True)
        category = Category(name="Workflow Blindbox", slug="workflow-blindbox", is_active=True)
        db.add_all([brand, category])
        db.flush()

        product = BlindboxProduct(
            brand_id=brand.id,
            category_id=category.id,
            title="Workflow Box",
            slug="workflow-box",
            description="Demo sealed box",
            seal_condition="sealed",
            randomness_type="random",
            duplicates_possible=True,
            status="active",
        )
        db.add(product)
        db.flush()

        sku = BlindboxSku(product_id=product.id, sku_code="WORKFLOW-BOX-01", price_minor=100000, currency_code="VND", status="active")
        db.add(sku)
        db.flush()
        db.add(ShopInventory(sku_id=sku.id, on_hand_qty=5, reserved_qty=0, version=0))
        db.commit()
        sku_id = str(sku.id)

    denied = client.post(
        f"/api/v1/shop/inventory/{sku_id}/adjust",
        headers=auth(buyer["access_token"]),
        json={"quantity_delta": 2, "reason": "workflow test"},
    )
    assert denied.status_code == 403

    accepted = client.post(
        f"/api/v1/shop/inventory/{sku_id}/adjust",
        headers=auth(operator["access_token"]),
        json={"quantity_delta": 2, "reason": "Restocked"},
    )
    assert accepted.status_code == 200
