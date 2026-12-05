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
        f"sqlite+pysqlite:///{tmp_path / 'journal.db'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        post = JournalPost(
            slug="cond-9-10",
            title="Cond 9/10 nghĩa là gì?",
            body="Giải thích thang điểm tình trạng.",
            status="published",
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


def test_comment_requires_login(journal_api):
    client, _headers, post_id = journal_api
    response = client.post(f"/api/v1/journal/{post_id}/comments", json={"body": "Hay quá"})
    assert response.status_code == 401


def test_authenticated_reader_can_comment_and_count_updates(journal_api):
    client, headers, post_id = journal_api

    created = client.post(
        f"/api/v1/journal/{post_id}/comments",
        headers=headers,
        json={"body": "Bài viết rất hữu ích."},
    )
    assert created.status_code == 201
    assert created.json()["author_name"] == "Reader"

    listed = client.get(f"/api/v1/journal/{post_id}/comments")
    assert listed.status_code == 200
    assert [item["body"] for item in listed.json()["items"]] == ["Bài viết rất hữu ích."]

    posts = client.get("/api/v1/journal")
    assert posts.status_code == 200
    assert posts.json()["items"][0]["comment_count"] == 1


def test_comment_validation_and_missing_post(journal_api):
    client, headers, post_id = journal_api

    too_short = client.post(
        f"/api/v1/journal/{post_id}/comments",
        headers=headers,
        json={"body": "x"},
    )
    assert too_short.status_code == 422

    missing = client.get("/api/v1/journal/00000000-0000-0000-0000-000000000000/comments")
    assert missing.status_code == 404
