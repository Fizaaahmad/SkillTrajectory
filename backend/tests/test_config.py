import pytest
from pydantic import ValidationError

from app.core.config import Settings


@pytest.mark.parametrize(
    "url",
    [
        "not-a-url",
        "sqlite:///local.db",
        "postgresql://user:password@localhost/db",
        "postgresql+psycopg://user@localhost/db",
        "postgresql+psycopg://user:password@localhost/",
        "postgresql+psycopg://user:password@/db",
        "postgresql+psycopg://user:password@localhost:bad/db",
        "postgresql+psycopg://user:password@localhost:70000/db",
        "postgresql+psycopg://user:password@host1,host2/db",
        "postgresql+psycopg://user:password@localhost/db?connect_timeout=60",
        "postgresql+psycopg://user:password@localhost/db?host=another-host",
        "postgresql+psycopg://user:password@localhost/db?sslmode=invalid",
        "postgresql+psycopg://user:password@localhost/db?sslmode=require&sslmode=disable",
    ],
)
def test_invalid_database_configuration_is_rejected_without_secrets(url):
    with pytest.raises(ValidationError) as error:
        Settings(database_url=url, _env_file=None)
    assert url not in str(error.value)


def test_settings_repr_hides_credentials():
    settings = Settings(
        database_url="postgresql+psycopg://user:private%40value@127.0.0.1:15432/db",
        _env_file=None,
    )
    assert "private" not in repr(settings)
    assert "private" not in str(settings.database_url)


def test_environment_overrides_env_file(tmp_path, monkeypatch):
    env = tmp_path / ".env"
    env.write_text("APP_NAME=file name")
    monkeypatch.setenv("APP_NAME", "process name")
    settings = Settings(
        database_url="postgresql+psycopg://test:test@127.0.0.1/test",
        _env_file=env,
    )
    assert settings.app_name == "process name"
