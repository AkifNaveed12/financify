from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.exceptions import ApiError


@lru_cache
def get_engine():
    url = get_settings().sqlalchemy_url
    if not url:
        raise ApiError(503, "SERVICE_UNAVAILABLE", "Database is not configured.")
    # Session pooler on Supabase; keep the pool small for the free tier.
    return create_engine(url, pool_size=5, max_overflow=5, pool_pre_ping=True,
                         connect_args={"connect_timeout": 10})


def get_db() -> Iterator[Session]:
    with sessionmaker(get_engine(), expire_on_commit=False)() as s:
        yield s
