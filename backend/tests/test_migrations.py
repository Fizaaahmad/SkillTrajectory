import os
import subprocess
import sys
from pathlib import Path

from alembic.script import ScriptDirectory
from sqlalchemy.pool import NullPool

from app.db import migrations
from app.db.session import get_engine


def test_expected_heads_follow_migration_files(tmp_path, monkeypatch):
    versions = tmp_path / "migrations" / "versions"
    versions.mkdir(parents=True)
    (versions / "a.py").write_text("revision='a'\ndown_revision=None\n")
    monkeypatch.setattr(migrations, "BACKEND_ROOT", tmp_path)
    migrations.get_expected_heads.cache_clear()
    try:
        assert migrations.get_expected_heads() == frozenset(["a"])
        (versions / "b.py").write_text("revision='b'\ndown_revision='a'\n")
        migrations.get_expected_heads.cache_clear()
        assert migrations.get_expected_heads() == frozenset(["b"])
    finally:
        migrations.get_expected_heads.cache_clear()


def test_readiness_engine_has_no_pool_queue():
    assert isinstance(get_engine().pool, NullPool)


def test_generated_migration_passes_lint_and_format(tmp_path):
    root = Path(__file__).resolve().parents[1]
    (tmp_path / "versions").mkdir()
    (tmp_path / "script.py.mako").write_text((root / "migrations" / "script.py.mako").read_text())
    script = ScriptDirectory(str(tmp_path))
    revision = script.generate_revision("test_revision", "empty migration", head="base")
    ruff = Path(sys.executable).parent / ("ruff.exe" if os.name == "nt" else "ruff")
    for args in [["check"], ["format", "--check"]]:
        result = subprocess.run(
            [str(ruff), *args, "--config", str(root / "pyproject.toml"), revision.path],
            capture_output=True,
            text=True,
        )
        assert result.returncode == 0, result.stdout + result.stderr
