from functools import lru_cache
import secrets
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "CHAOS VERSE API"
    APP_ENV: str = "development"
    HOST: str = "127.0.0.1"
    PORT: int = 8000

    DATABASE_URL: str = "sqlite+aiosqlite:///./chaosverse.db"
    JWT_SECRET_KEY: str = secrets.token_urlsafe(48)
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_EXPIRE_MINUTES: int = 15
    JWT_REFRESH_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: str = (
        "http://127.0.0.1:5173,http://localhost:5173,https://appassets.androidplatform.net"
    )

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@chaosverse.local"

    ADMOB_APP_ID: str = ""
    ADMOB_REWARDED_UNIT_ID: str = ""
    ADMOB_INTERSTITIAL_UNIT_ID: str = ""
    ADMOB_SSV_KEY_PEM: str = ""
    GOOGLE_PLAY_PACKAGE_NAME: str = "com.chaosverse.game"
    GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: str = ""

    ADMIN_BOOTSTRAP_EMAIL: str = ""
    ADMIN_BOOTSTRAP_USERNAME: str = ""
    ADMIN_BOOTSTRAP_PASSWORD: str = ""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
