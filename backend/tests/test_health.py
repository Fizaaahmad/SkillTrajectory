from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.db.session import get_engine
from app.main import create_app


@pytest.fixture
def client():
    app = create_app()
    engine = MagicMock()
    app.dependency_overrides[get_engine] = lambda: engine
    with TestClient(app) as client:
        yield client, engine


def test_liveness_does_not_connect_to_database(client):
    http, engine = client
    assert http.get("/health/live").json() == {"status": "alive"}
    engine.connect.assert_not_called()


def test_ready_when_database_and_schema_are_available(client):
    http, engine = client
    engine.connect.return_value.__enter__.return_value.scalar.side_effect = [True, "0001"]
    response = http.get("/health/ready")
    assert response.status_code == 200
    assert response.json()["database"] == "connected"


def test_unavailable_database_returns_503_without_credentials(client):
    http, engine = client
    engine.connect.side_effect = OperationalError("secret connection", {}, Exception("secret"))
    response = http.get("/health/ready")
    assert response.status_code == 503
    assert "secret" not in response.text


@pytest.mark.parametrize("vector,revision", [(False, "0001"), (True, "old")])
def test_unprepared_schema_is_not_ready(client, vector, revision):
    http, engine = client
    engine.connect.return_value.__enter__.return_value.scalar.side_effect = [vector, revision]
    assert http.get("/health/ready").status_code == 503
