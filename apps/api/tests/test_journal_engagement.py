from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.base import Base
import app.db.models  # noqa: F401
from app.db.models.storefront import JournalPost
from app.db.session import get_session
from app.main import app


@pytest.fixture()
def journal_api(tmp_path):
    engine = create_engine(
        f"sqlite+pysqlite:///{tmp_path / 'journal-engagement.db'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        post = JournalPost(
            slug="cond-9-10",
            title="Cond 9/10 nghĩa là gì?",
            body="Giải thích thang điểm tình trạng.",
            status="published",
            view_count=5,
            published_at=datetime.now(timezone.utc),
        )
        db.add(post)
        db.commit()
        post_id = str(post.id)

    def override_session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as client:
        registered = client.post("/api/v1/auth/register", json={
            "email": "reader@example.test",
            "password": "secure123",
            "display_name": "Reader",
        })
        assert registered.status_code == 201
        headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
        yield client, headers, post_id
    app.dependency_overrides.clear()
    engine.dispose()


def test_like_requires_login(journal_api):
    client, _headers, post_id = journal_api
    response = client.post(f"/api/v1/journal/{post_id}/like")
    assert response.status_code == 401


def test_like_toggles_and_count_is_public(journal_api):
    client, headers, post_id = journal_api

    liked = client.post(f"/api/v1/journal/{post_id}/like", headers=headers)
    assert liked.status_code == 200
    assert liked.json() == {"liked": True, "like_count": 1}

    listed = client.get("/api/v1/journal").json()
    assert listed["items"][0]["like_count"] == 1

    unliked = client.post(f"/api/v1/journal/{post_id}/like", headers=headers)
    assert unliked.status_code == 200
    assert unliked.json() == {"liked": False, "like_count": 0}


def test_view_increments_and_is_listed(journal_api):
    client, _headers, post_id = journal_api

    first = client.post(f"/api/v1/journal/{post_id}/view")
    assert first.status_code == 200
    assert first.json() == {"view_count": 6}

    second = client.post(f"/api/v1/journal/{post_id}/view")
    assert second.json() == {"view_count": 7}

    listed = client.get("/api/v1/journal").json()
    assert listed["items"][0]["view_count"] == 7


def test_subscribe_is_idempotent_and_can_be_removed(journal_api):
    client, headers, _post_id = journal_api

    initial = client.get("/api/v1/journal/subscription", headers=headers)
    assert initial.status_code == 200
    assert initial.json() == {"subscribed": False, "subscriber_count": 0}

    first = client.post("/api/v1/journal/subscribe", headers=headers)
    assert first.status_code == 200
    assert first.json() == {"subscribed": True, "subscriber_count": 1}

    second = client.post("/api/v1/journal/subscribe", headers=headers)
    assert second.json() == {"subscribed": True, "subscriber_count": 1}

    listed = client.get("/api/v1/journal").json()
    assert listed["subscriber_count"] == 1

    removed = client.delete("/api/v1/journal/subscribe", headers=headers)
    assert removed.status_code == 200
    assert removed.json() == {"subscribed": False, "subscriber_count": 0}
