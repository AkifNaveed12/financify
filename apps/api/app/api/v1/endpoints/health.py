from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.core.config import get_settings

router = APIRouter(tags=["health"])


class Health(BaseModel):
    status: str
    service: str
    version: str


class Ready(BaseModel):
    status: str
    checks: dict[str, str]


@router.get("/health", response_model=Health)
def health():
    s = get_settings()
    return Health(status="ok", service=s.app_name, version=s.app_version)


@router.get("/ready", response_model=Ready, responses={503: {"model": Ready}})
def ready():
    s = get_settings()
    # shortcut: config presence only; Phase 2 replaces with a live DB/storage ping.
    checks = {
        "database": "ok" if s.database_url else "not_configured",
        "storage": "ok" if s.supabase_url and s.supabase_service_role_key else "not_configured",
    }
    ok = all(v == "ok" for v in checks.values())
    body = Ready(status="ready" if ok else "not_ready", checks=checks)
    return JSONResponse(body.model_dump(), status_code=200 if ok else 503)
