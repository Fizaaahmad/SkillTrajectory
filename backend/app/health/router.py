import logging
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import get_engine

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
def live() -> dict[str, str]:
    return {"status": "alive"}


@router.get("/ready")
def ready(engine: Annotated[Engine, Depends(get_engine)]) -> JSONResponse:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            vector = connection.scalar(
                text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')")
            )
            migration = connection.scalar(text("SELECT version_num FROM alembic_version LIMIT 1"))
        if not vector or migration != "0001":
            return JSONResponse(
                status_code=503,
                content={"status": "not_ready", "database": "connected", "schema": "not_ready"},
            )
    except SQLAlchemyError:
        logger.warning("Database readiness check failed")
        return JSONResponse(
            status_code=503, content={"status": "not_ready", "database": "unavailable"}
        )
    return JSONResponse(content={"status": "ready", "database": "connected", "schema": "ready"})
