from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env", extra="ignore", hide_input_in_errors=True
    )

    app_name: str = "SkillTrajectory API"
    database_url: SecretStr
    cors_origins: list[str] = ["http://localhost:3000"]

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: SecretStr) -> SecretStr:
        try:
            url = make_url(value.get_secret_value())
            valid = (
                url.drivername == "postgresql+psycopg"
                and url.host
                and "," not in url.host
                and url.username
                and url.password
                and url.database
                and set(url.query)
                <= {"sslmode", "sslrootcert", "sslcert", "sslkey", "application_name"}
                and all(isinstance(option, str) for option in url.query.values())
                and url.query.get("sslmode", "prefer")
                in {"disable", "allow", "prefer", "require", "verify-ca", "verify-full"}
                and (url.port is None or 1 <= url.port <= 65535)
            )
        except (ArgumentError, ValueError):
            valid = False
        if not valid:
            raise ValueError(
                "DATABASE_URL must be a postgresql+psycopg URL with one host, "
                "a valid port, username, password, database, and supported TLS options"
            )
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
