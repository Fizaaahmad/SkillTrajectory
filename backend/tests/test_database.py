import os
import socket
import uuid

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool

from app.core.config import BACKEND_ROOT, get_settings
from app.db.migrations import get_expected_heads
from app.db.session import get_engine
from app.main import create_app

pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(
        os.getenv("RUN_DB_TESTS") != "1", reason="Set RUN_DB_TESTS=1 for PostgreSQL"
    ),
]


@pytest.fixture
def database():
    # Never downgrade or change the developer's database. Use a disposable sibling DB.
    url = make_url(get_settings().database_url.get_secret_value())
    name = "skilltrajectory_test_" + uuid.uuid4().hex
    admin = create_engine(url, isolation_level="AUTOCOMMIT", poolclass=NullPool)
    engine = None
    created = False
    try:
        with admin.connect() as connection:
            connection.execute(text(f'CREATE DATABASE "{name}"'))
            created = True
        engine = create_engine(
            url.set(database=name),
            poolclass=NullPool,
            connect_args={"connect_timeout": 2, "options": "-c statement_timeout=1000"},
        )
        yield engine
    finally:
        if engine:
            engine.dispose()
        if created:
            with admin.connect() as connection:
                connection.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
        admin.dispose()


def migrate(engine, revision, *, downgrade=False):
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_ROOT / "migrations"))
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        (command.downgrade if downgrade else command.upgrade)(config, revision)


def health(engine):
    app = create_app()
    app.dependency_overrides[get_engine] = lambda: engine
    with TestClient(app) as client:
        return client.get("/health/ready")


def test_empty_database_is_connected_but_schema_not_ready(database):
    response = health(database)
    assert response.status_code == 503
    assert response.json()["database"] == "connected"
    assert response.json()["reason"] == "schema_not_ready"


def test_upgrade_vector_and_readiness(database):
    migrate(database, "head")
    with database.connect() as connection:
        assert connection.scalar(text("SELECT '[1,2,3]'::vector <-> '[1,2,3]'::vector")) == 0
        assert frozenset(connection.scalars(text("SELECT version_num FROM alembic_version"))) == (
            get_expected_heads()
        )
    assert health(database).status_code == 200
    migrate(database, "head")  # Idempotent at head.


def test_downgrade_preserves_shared_extension_and_upgrade_recovers(database):
    with database.begin() as connection:
        connection.execute(text("CREATE EXTENSION vector"))
    migrate(database, "head")
    migrate(database, "base", downgrade=True)
    assert health(database).status_code == 503
    with database.connect() as connection:
        assert connection.scalar(
            text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector')")
        )
    migrate(database, "head")
    assert health(database).status_code == 200


def test_missing_vector_and_unknown_revision_are_schema_failures(database):
    migrate(database, "head")
    with database.begin() as connection:
        connection.execute(text("DROP EXTENSION vector"))
    response = health(database)
    assert response.status_code == 503
    assert response.json()["database"] == "connected"
    with database.begin() as connection:
        connection.execute(text("CREATE EXTENSION vector"))
        connection.execute(text("UPDATE alembic_version SET version_num='unknown_revision'"))
    assert health(database).json()["reason"] == "schema_not_ready"


def test_database_statement_timeout_is_enforced(database):
    from sqlalchemy.exc import OperationalError

    with database.connect() as connection:
        assert connection.scalar(text("SHOW statement_timeout")) == "1s"
        with pytest.raises(OperationalError) as error:
            connection.execute(text("SELECT pg_sleep(3)"))
        assert error.value.orig.sqlstate == "57014"


def test_connection_refusal_is_not_a_schema_failure():
    # Reserve a local non-listening port so no database can accept this connection.
    with socket.socket() as reserved:
        reserved.bind(("127.0.0.1", 0))
        url = make_url(get_settings().database_url.get_secret_value()).set(
            host="127.0.0.1", port=reserved.getsockname()[1]
        )
        engine = create_engine(url, poolclass=NullPool, connect_args={"connect_timeout": 2})
        try:
            response = health(engine)
            assert response.status_code == 503
            assert response.json()["reason"] == "database_unavailable"
            assert response.json()["schema"] == "unknown"
        finally:
            engine.dispose()
