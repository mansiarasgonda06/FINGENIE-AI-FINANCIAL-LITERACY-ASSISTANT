from __future__ import annotations

import os
import tempfile
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent
IS_VERCEL = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))
DEFAULT_DB_PATH = (
    Path(tempfile.gettempdir()) / "fingenie" / "fingenie_dev.db"
    if IS_VERCEL
    else (BASE_DIR / "fingenie_dev.db")
)


def _is_real_key(value: str) -> bool:
    key = (value or "").strip()
    return bool(key and not key.startswith("your_") and not key.startswith("replace-"))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BASE_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "FinGenie"
    APP_ENV: str = "production" if IS_VERCEL else "development"
    APP_DEBUG: bool = False
    SECRET_KEY: str = "dev-insecure-change-me-in-production-fingenie-secret-key"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    DATABASE_URL: str = f"sqlite:///{DEFAULT_DB_PATH.as_posix()}"

    AI_PROVIDER: str = "auto"  # 'auto' | 'openai' | 'gemini'
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    MAX_UPLOAD_SIZE_MB: int = 10
    AI_RATE_LIMIT_PER_MINUTE: int = 20

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        vercel_url = os.getenv("VERCEL_URL", "").strip()
        if vercel_url:
            origins.append(f"https://{vercel_url}")
        prod_url = os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "").strip()
        if prod_url:
            origins.append(f"https://{prod_url}")
        return list(dict.fromkeys(origins)) or ["http://localhost:5173"]

    @property
    def max_upload_size_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def effective_gemini_key(self) -> str:
        return (self.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY", "")).strip()

    @property
    def effective_openai_key(self) -> str:
        return (self.OPENAI_API_KEY or os.getenv("OPENAI_API_KEY", "")).strip()

    @property
    def is_gemini_configured(self) -> bool:
        return _is_real_key(self.effective_gemini_key)

    @property
    def is_openai_configured(self) -> bool:
        return _is_real_key(self.effective_openai_key)

    @property
    def active_ai_provider(self) -> str | None:
        pref = (self.AI_PROVIDER or "auto").strip().lower()
        if pref == "openai":
            return "openai" if self.is_openai_configured else None
        if pref == "gemini":
            return "gemini" if self.is_gemini_configured else None
        if self.is_openai_configured:
            return "openai"
        if self.is_gemini_configured:
            return "gemini"
        return None

    @property
    def is_ai_configured(self) -> bool:
        return self.active_ai_provider is not None

    @property
    def active_ai_model(self) -> str | None:
        provider = self.active_ai_provider
        if provider == "openai":
            return self.OPENAI_MODEL
        if provider == "gemini":
            return self.GEMINI_MODEL
        return None


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if IS_VERCEL and settings.DATABASE_URL.startswith("sqlite:///") and ":memory:" not in settings.DATABASE_URL:
        try:
            DEFAULT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        except OSError:
            pass
    return settings
