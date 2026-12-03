import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db.base import Base
from app.db.session import get_session
from app.db.models.identity import Role, User, UserRole
from app.main import app


@pytest.fixture()
def role_api(tmp_path):
    engine = create_engine(f"sqlite+pysqlite:///{tmp_path / 'roles.db'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)

    def override_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        yield client, engine
    app.dependency_overrides.clear()
    engine.dispose()


def test_guest_can_browse_and_buyer_can_register_login_logout(role_api):
    role_api, engine = role_api

    catalog = role_api.get("/api/v1/blindboxes")
    assert catalog.status_code == 200

    me_without_token = role_api.get("/api/v1/auth/me")
    assert me_without_token.status_code == 401

    registered = role_api.post("/api/v1/auth/register", json={
        "email": "Buyer@Example.test",
        "password": "secure123",
        "display_name": "Test Buyer",
    })
    assert registered.status_code == 201
    token = registered.json()["access_token"]

    me = role_api.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "buyer@example.test"

    login = role_api.post("/api/v1/auth/login", json={
        "email": "buyer@example.test",
        "password": "secure123",
    })
    assert login.status_code == 200

    logout = role_api.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert logout.status_code == 204

    revoked = role_api.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert revoked.status_code == 401


def test_duplicate_registration_and_wrong_login(role_api):
    role_api, engine = role_api
    payload = {"email": "dup@example.test", "password": "secure123", "display_name": "Duplicate"}
    assert role_api.post("/api/v1/auth/register", json=payload).status_code == 201
    assert role_api.post("/api/v1/auth/register", json=payload).status_code == 409

    wrong = role_api.post("/api/v1/auth/login", json={
        "email": "dup@example.test",
        "password": "wrong-pass",
    })
    assert wrong.status_code == 401


def test_role_boundaries_are_checked(role_api):
    role_api, engine = role_api

    users = {}
    for email, name in [
        ("role-buyer@example.test", "Role Buyer"),
        ("shop@example.test", "Shop Operator"),
        ("moderator@example.test", "Moderator"),
        ("admin@example.test", "Admin User"),
    ]:
        response = role_api.post("/api/v1/auth/register", json={
            "email": email,
            "password": "secure123",
            "display_name": name,
        })
        assert response.status_code == 201
        users[email] = response.json()

    with Session(engine) as db:
        role_defs = {
            "SHOP_OPERATOR": "Blindbox shop operator",
            "MODERATOR": "Marketplace moderator",
            "ADMIN": "Hype2Hand administrator",
        }
        roles = {}
        for code, name in role_defs.items():
            role = Role(code=code, name=name)
            db.add(role)
            db.flush()
            roles[code] = role

        for email, code in [
            ("shop@example.test", "SHOP_OPERATOR"),
            ("moderator@example.test", "MODERATOR"),
            ("admin@example.test", "ADMIN"),
        ]:
            user = db.execute(select(User).where(User.email_normalized == email)).scalar_one()
            db.add(UserRole(user_id=user.id, role_id=roles[code].id))
        db.commit()

    def auth(email):
        return {"Authorization": f"Bearer {users[email]['access_token']}"}

    assert role_api.get("/api/v1/shop/authorization-check", headers=auth("role-buyer@example.test")).status_code == 403
    assert role_api.get("/api/v1/shop/authorization-check", headers=auth("shop@example.test")).status_code == 200
    assert role_api.get("/api/v1/moderation/authorization-check", headers=auth("shop@example.test")).status_code == 403
    assert role_api.get("/api/v1/moderation/authorization-check", headers=auth("moderator@example.test")).status_code == 200
    assert role_api.get("/api/v1/admin/authorization-check", headers=auth("moderator@example.test")).status_code == 403
    assert role_api.get("/api/v1/admin/authorization-check", headers=auth("admin@example.test")).status_code == 200
