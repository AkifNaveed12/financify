from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "hisaab-guard-api"
    app_version: str = "0.1.0"
    environment: str = "local"
    # Comma-separated exact origins, e.g. "http://localhost:3000,https://x.vercel.app"
    cors_origins: str = "http://localhost:3000"
    log_level: str = "INFO"

    # Wired in Phase 2 (database/storage). Empty means "not configured" -> /ready reports it.
    database_url: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
