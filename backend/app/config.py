"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent  # backend/
PROJECT_ROOT = BASE_DIR.parent


class Settings(BaseSettings):
    """Runtime settings. Values come from environment or a .env file."""

    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / ".env", BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CampusFlow"
    app_version: str = "1.0.0"
    environment: str = "development"
    debug: bool = False

    database_url: str = f"sqlite:///{(BASE_DIR / 'campusflow.db').as_posix()}"

    upload_dir: str = str(BASE_DIR / "uploads")
    max_resume_size_mb: int = 2
    allowed_resume_extensions: str = ".pdf,.doc,.docx"

    cors_origins: str = "*"
    frontend_dir: str = str(PROJECT_ROOT / "frontend")

    @field_validator("database_url")
    @classmethod
    def resolve_sqlite_path(cls, value: str) -> str:
        """Make relative SQLite paths stable no matter the working directory."""
        prefix = "sqlite:///"
        if not value.startswith(prefix) or value.startswith("sqlite:////"):
            return value
        raw_path = Path(value[len(prefix):])
        if raw_path.is_absolute():
            return value
        resolved = (BASE_DIR / raw_path).resolve()
        return f"{prefix}{resolved.as_posix()}"

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        if not path.is_absolute():
            path = (BASE_DIR / path).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def frontend_path(self) -> Path:
        path = Path(self.frontend_dir)
        if not path.is_absolute():
            path = (BASE_DIR / path).resolve()
        return path

    @property
    def max_resume_bytes(self) -> int:
        return self.max_resume_size_mb * 1024 * 1024

    @property
    def allowed_extensions(self) -> set[str]:
        return {
            ext.strip().lower()
            for ext in self.allowed_resume_extensions.split(",")
            if ext.strip()
        }

    @property
    def cors_origin_list(self) -> list[str]:
        raw = self.cors_origins.strip()
        if raw == "*":
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
