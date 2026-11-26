import os

import pytest
from sqlalchemy import text

from app.db.session import get_engine


@pytest.mark.integration
@pytest.mark.skipif(os.getenv("RUN_DB_TESTS") != "1", reason="Set RUN_DB_TESTS=1 for PostgreSQL")
def test_postgres_vector_and_migration():
    with get_engine().connect() as connection:
        assert connection.scalar(text("SELECT '[1,2,3]'::vector <-> '[1,2,3]'::vector")) == 0
        assert connection.scalar(text("SELECT version_num FROM alembic_version")) == "0001"
