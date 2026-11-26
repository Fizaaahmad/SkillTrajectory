from functools import lru_cache

from alembic.script import ScriptDirectory

from app.core.config import BACKEND_ROOT


@lru_cache
def get_expected_heads() -> frozenset[str]:
    return frozenset(ScriptDirectory(str(BACKEND_ROOT / "migrations")).get_heads())
