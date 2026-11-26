import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import DBAPIError, OperationalError, SQLAlchemyError

from app.db.migrations import get_expected_heads
from app.db.session import get_engine

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/health", tags=["health"])


class Liveness(BaseModel):
    status: Literal["alive"] = "alive"


class Readiness(BaseModel):
    status: Literal["ready", "not_ready"]
    database: Literal["connected", "unavailable"]
    schema_state: Literal["ready", "not_ready", "unknown"] = Field(alias="schema")
    reason: Literal["database_unavailable", "schema_not_ready", "check_failed"] | None = None


@router.get("/live", response_model=Liveness)
def live(response: Response) -> Liveness:
    response.headers["Cache-Control"] = "no-store"
    return Liveness()


@router.get(
    "/ready",
    response_model=Readiness,
    responses={503: {"model": Readiness, "description": "Database or schema is not ready"}},
)
def ready(
    response: Response,
    engine: Annotated[Engine, Depends(get_engine)],
    expected_heads: Annotated[frozenset[str], Depends(get_expected_heads)],
) -> Readiness:
    response.headers["Cache-Control"] = "no-store"
    connected = False
    result = Readiness(
        status="not_ready", database="unavailable", schema="unknown", reason="database_unavailable"
    )
    try:
        with engine.connect() as connection:
            connected = True
            vector, version_table = connection.execute(
                text(
                    "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector'), "
                    "to_regclass('alembic_version') IS NOT NULL"
                )
            ).one()
            heads = (
                frozenset(connection.scalars(text("SELECT version_num FROM alembic_version")))
                if version_table
                else frozenset()
            )
        schema_ready = bool(vector and version_table and expected_heads and heads == expected_heads)
        result = Readiness(
            status="ready" if schema_ready else "not_ready",
            database="connected",
            schema="ready" if schema_ready else "not_ready",
            reason=None if schema_ready else "schema_not_ready",
        )
    except SQLAlchemyError as exc:
        sqlstate = getattr(getattr(exc, "orig", None), "sqlstate", None)
        disconnected = (
            not connected
            or (isinstance(exc, DBAPIError) and exc.connection_invalidated)
            or (sqlstate is not None and sqlstate.startswith("08"))
            or (isinstance(exc, OperationalError) and sqlstate is None)
        )
        result = Readiness(
            status="not_ready",
            database="unavailable" if disconnected else "connected",
            schema="unknown" if disconnected or sqlstate == "57014" else "not_ready",
            reason="database_unavailable" if disconnected else "check_failed",
        )
    if result.status != "ready":
        response.status_code = 503
        logger.warning("Readiness failed: %s", result.reason)
    return result
