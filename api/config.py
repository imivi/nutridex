from enum import Enum
from pathlib import Path
from typing import Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

API_DIR = Path(__file__).resolve().parent
ROOT_DIR = API_DIR.parent


class Environment(str, Enum):
    DEVELOPMENT = "development"
    PRODUCTION = "production"


class Settings(BaseSettings):
    """Pydantic schema to validate environment variables from .env or system environment."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(API_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    env: Environment = Field(
        default=Environment.DEVELOPMENT,
        alias="ENV",
        description="Application environment mode ('development' or 'production')",
    )
    default_admin_password: Optional[str] = Field(
        default=None,
        alias="DEFAULT_ADMIN_PASSWORD",
        description="Password used to initialize the admin user on first launch",
    )
    database_path: Optional[str] = Field(
        default=None,
        alias="DATABASE_PATH",
        description="Path to the SQLite database file",
    )
    database_url: Optional[str] = Field(
        default=None,
        alias="DATABASE_URL",
        description="Full database connection URL (e.g. postgresql://... or sqlite:///...)",
    )

    @field_validator("env", mode="before")
    @classmethod
    def normalize_environment(cls, v: object) -> str:
        if isinstance(v, str):
            val = v.strip().lower()
            if val in ("prod", "production"):
                return Environment.PRODUCTION.value
            if val in ("dev", "development"):
                return Environment.DEVELOPMENT.value
            raise ValueError(
                f"Invalid ENV value '{v}'. Must be 'development' or 'production'."
            )
        return str(v)

    @property
    def is_production(self) -> bool:
        return self.env == Environment.PRODUCTION

    @property
    def is_development(self) -> bool:
        return self.env == Environment.DEVELOPMENT


# Global validated settings singleton
settings = Settings()

