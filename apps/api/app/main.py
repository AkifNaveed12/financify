import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.endpoints import health
from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import RequestIdMiddleware, setup_logging


def _warm() -> None:
    """Pay cold-start costs (heavy imports, model, rule catalog) before the first upload."""
    try:
        import pandas  # noqa: F401
        import pdfplumber  # noqa: F401
        from sqlalchemy.orm import Session

        from app.db.session import get_engine
        from app.services.ml import _load
        from app.services.pipeline import _sync_rule_catalog
        _load()
        if get_settings().database_url:
            with Session(get_engine()) as db:
                _sync_rule_catalog(db)
                db.commit()
    except Exception:  # warm-up is best effort; requests still do the work if it fails
        logging.getLogger("app").warning("warmup_failed", exc_info=True)


@asynccontextmanager
async def _lifespan(app: FastAPI):
    threading.Thread(target=_warm, daemon=True).start()
    if get_settings().database_url:
        from app.services import worker
        worker.start()
    yield


def create_app() -> FastAPI:
    s = get_settings()
    setup_logging(s.log_level)
    app = FastAPI(lifespan=_lifespan, title="Hisaab Guard API", version=s.app_version,
                  description="AI-assisted financial review. Not an FBR product; findings are "
                              "review signals, not legal or fraud determinations.")
    app.add_middleware(RequestIdMiddleware)
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origin_list,
                       allow_origin_regex=s.cors_origin_regex or None, allow_credentials=True,
                       allow_methods=["*"], allow_headers=["*"],
                       expose_headers=["X-Request-ID"])
    register_exception_handlers(app)
    app.include_router(health.router)
    app.include_router(api_router)
    return app


app = create_app()
