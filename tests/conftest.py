"""Pytest fixtures. Uses an isolated temporary SQLite database."""

import os
import tempfile
from pathlib import Path

import pytest

TMP_DIR = Path(tempfile.mkdtemp(prefix="campusflow-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(TMP_DIR / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(TMP_DIR / "uploads")
os.environ["ENVIRONMENT"] = "test"
os.environ["DEBUG"] = "false"

from fastapi.testclient import TestClient  # noqa: E402

from app import models  # noqa: E402
from app.database import SessionLocal, init_db  # noqa: E402
from app.main import app  # noqa: E402

init_db()


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def clean_state(client):
    """Keep each test independent."""
    yield
    with SessionLocal() as db:
        db.query(models.Goal).delete()
        db.query(models.Skill).delete()
        db.query(models.Application).delete()
        db.query(models.Question).update(
            {"is_completed": False, "completed_at": None}
        )
        db.commit()


def make_application(client, **overrides):
    payload = {
        "company": "Acme Corp",
        "role": "Backend Developer",
        "location": "Bengaluru",
        "status": "Applied",
        "applied_date": "2026-02-10",
        "notes": "Referred by senior.",
    }
    payload.update(overrides)
    response = client.post("/api/applications", json=payload)
    assert response.status_code == 201, response.text
    return response.json()
