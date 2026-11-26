"""Enable pgvector; business tables arrive in later phases."""

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")


def downgrade():
    # Extensions are shared database infrastructure and may predate this project.
    # Leave vector installed; downgrading still removes this Alembic revision.
    pass
