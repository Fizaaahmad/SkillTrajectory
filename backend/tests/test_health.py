from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError, ProgrammingError

from app.db.migrations import get_expected_heads
from app.db.session import get_engine
from app.main import create_app


@pytest.fixture
def client():
    app = create_app()
    engine = MagicMock()
    connection = engine.connect.return_value.__enter__.return_value
    connection.execute.return_value.one.return_value = (True, True)
    connection.scalars.return_value = ["future-a", "future-b"]
    app.dependency_overrides[get_engine] = lambda: engine
    app.dependency_overrides[get_expected_heads] = lambda: frozenset(["future-a", "future-b"])
    with TestClient(app) as http:
        yield http, engine, connection


def test_liveness_does_not_connect_to_database(client):
    http, engine, _ = client
    response = http.get("/health/live")
    assert response.json() == {"status": "alive"}
    assert response.headers["cache-control"] == "no-store"
    engine.connect.assert_not_called()


def test_ready_compares_all_heads_without_literal_revision(client):
    http, _, _ = client
    response = http.get("/health/ready")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "database": "connected",
        "schema": "ready",
        "reason": None,
    }
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("vector,table", [(False, True), (True, False)])
def test_missing_schema_is_connected_but_not_ready(client, vector, table):
    http, _, connection = client
    connection.execute.return_value.one.return_value = (vector, table)
    response = http.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["database"] == "connected"
    assert response.json()["reason"] == "schema_not_ready"
    if not table:
        connection.scalars.assert_not_called()


@pytest.mark.parametrize("heads", [[], ["old"], ["future-a"], ["future-a", "future-b", "extra"]])
def test_migration_mismatch(client, heads):
    http, _, connection = client
    connection.scalars.return_value = heads
    assert http.get("/health/ready").json()["reason"] == "schema_not_ready"


def test_connection_failure_excludes_secrets_from_response_and_logs(client, caplog):
    http, engine, _ = client
    engine.connect.side_effect = OperationalError("private-url", {}, Exception("private-password"))
    response = http.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["database"] == "unavailable"
    assert "private" not in response.text + caplog.text


def test_schema_query_error_is_not_a_connectivity_error(client):
    http, _, connection = client
    connection.execute.side_effect = ProgrammingError("private-sql", {}, Exception("private"))
    response = http.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["database"] == "connected"
    assert response.json()["schema"] == "not_ready"
    assert response.json()["reason"] == "check_failed"


def test_statement_timeout_is_classified_without_leaking_details(client):
    http, _, connection = client
    driver_error = Exception("private")
    driver_error.sqlstate = "57014"
    connection.execute.side_effect = OperationalError("private", {}, driver_error)
    response = http.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["database"] == "connected"
    assert response.json()["schema"] == "unknown"


def test_openapi_documents_health_contracts(client):
    http, _, _ = client
    operation = http.get("/openapi.json").json()["paths"]["/health/ready"]["get"]
    for status in ["200", "503"]:
        assert operation["responses"][status]["content"]["application/json"]["schema"]["$ref"]


def test_application_rejects_missing_migration_heads(monkeypatch):
    monkeypatch.setattr("app.main.get_expected_heads", lambda: frozenset())
    with pytest.raises(RuntimeError, match="No Alembic migration heads"):
        create_app()
