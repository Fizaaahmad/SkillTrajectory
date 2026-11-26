from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.db.migrations import get_expected_heads
from app.db.session import get_engine
from app.health.router import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = get_engine()
    try:
        yield
    finally:
        engine.dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    if not get_expected_heads():
        raise RuntimeError("No Alembic migration heads found; check the migration files")
    app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET"],
        allow_headers=[],
    )
    app.include_router(router)
    return app


app = create_app()
