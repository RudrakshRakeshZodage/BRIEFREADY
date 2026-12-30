"""Application configuration loaded safely from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed backend runtime settings."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "BriefReady API"
    app_version: str = "2.0.0"
    app_env: str = Field(default="development", alias="APP_ENV")

    groq_api_key: str = Field(default="", alias="GROQ_API_KEY")
    groq_primary_model: str = Field(default="openai/gpt-oss-120b", alias="GROQ_PRIMARY_MODEL")
    groq_fallback_model: str = Field(default="openai/gpt-oss-20b", alias="GROQ_FALLBACK_MODEL")
    groq_timeout_seconds: float = Field(default=30.0, alias="GROQ_TIMEOUT_SECONDS")

    sqlite_db_path: str = Field(default="data/briefready.db", alias="SQLITE_DB_PATH")
    cors_origins_raw: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )
    cors_origin_regex: str = Field(default="", alias="CORS_ORIGIN_REGEX")

    min_input_chars: int = Field(default=10, alias="MIN_INPUT_CHARS")
    max_input_chars: int = Field(default=15000, alias="MAX_INPUT_CHARS")
    rate_limit_rpm: int = Field(default=12, alias="RATE_LIMIT_RPM")

    @property
    def cors_origins(self) -> List[str]:
        origins = [item.strip() for item in self.cors_origins_raw.split(",") if item.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def resolved_db_path(self) -> Path:
        path = Path(self.sqlite_db_path)
        if not path.is_absolute():
            backend_root = Path(__file__).resolve().parent.parent
            path = backend_root / path
        return path


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
