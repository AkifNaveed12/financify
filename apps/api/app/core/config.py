from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_PARENTS = Path(__file__).resolve().parents
# repo-root .env for local dev; absent (and not needed) inside the container
_ROOT_ENV = _PARENTS[4] / ".env" if len(_PARENTS) > 4 else Path(".env")


def normalize_db_url(url: str) -> str:
    """Accept a raw Supabase URI (even with an unencoded '@' in the password) and return a
    SQLAlchemy psycopg URL."""
    if not url:
        return ""
    scheme, rest = url.split("://", 1)
    if "@" in rest:
        creds, host = rest.rsplit("@", 1)
        user, _, pwd = creds.partition(":")
        rest = f"{user}:{quote(pwd, safe='')}@{host}" if pwd and "%" not in pwd else rest
    return f"postgresql+psycopg://{rest}" if scheme in ("postgres", "postgresql") else url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(str(_ROOT_ENV), ".env"), extra="ignore")

    app_name: str = "hisaab-guard-api"
    app_version: str = "0.2.0"
    environment: str = "local"
    # Comma-separated exact origins, e.g. "http://localhost:3000,https://x.vercel.app"
    cors_origins: str = "http://localhost:3000"
    # Vercel preview/prod URLs for this project, matched by regex.
    cors_origin_regex: str = r"https://.*\.vercel\.app"
    log_level: str = "INFO"

    database_url: str = ""
    supabase_url: str = Field("", validation_alias=AliasChoices("SUPABASE_URL",
                                                                 "SUPABASE_PROJECT_URL"))
    supabase_service_role_key: str = Field(
        "", validation_alias=AliasChoices("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY"))
    storage_bucket: str = "documents"

    # Demo mode (api-specification.md §3.1): one shared server-side token -> demo firm.
    # Must be a long random secret; leave empty to disable.
    demo_api_token: str = ""

    # LLM providers (optional; deterministic results never depend on them)
    gemini_api_key: str = Field("", validation_alias=AliasChoices("GEMINI_API_KEY",
                                                                   "GEMINI_AI_KEY"))
    gemini_model: str = "gemini-flash-latest"
    # Tried in order when the primary is busy or out of quota (quotas are per model).
    gemini_fallback_models: str = ("gemini-3.5-flash,gemini-3.6-flash,gemini-flash-lite-latest,"
                                   "gemini-3.5-flash-lite")
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    llm_primary: str = "gemini"
    llm_timeout_s: float = 20.0

    # Upload limits (api-specification.md §10.1)
    max_file_bytes: int = 25 * 1024 * 1024
    max_files: int = 50
    max_zip_entries: int = 200
    max_zip_uncompressed_bytes: int = 100 * 1024 * 1024
    max_pdf_pages: int = 50
    max_sheet_rows: int = 20000

    @property
    def sqlalchemy_url(self) -> str:
        return normalize_db_url(self.database_url)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
