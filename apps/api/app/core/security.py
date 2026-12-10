"""Authentication + tenant resolution (api-specification.md §3).

- Supabase Auth access tokens are verified server-side against Supabase (`/auth/v1/user`), so
  signature, expiry and revocation are Supabase's decision, not ours.
- Optional demo mode: one long random server-side token maps to a demo firm (§3.1).
Firm scope always comes from the database membership, never from the request.
"""
import hmac
import time
import uuid
from dataclasses import dataclass

import httpx
from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ApiError
from app.db import models as m
from app.db.session import get_db

WRITE_ROLES = {"owner", "admin", "accountant"}
_cache: dict[str, tuple[float, dict]] = {}
_CACHE_TTL = 60.0


@dataclass
class Principal:
    user_id: uuid.UUID
    firm_id: uuid.UUID
    role: str
    is_demo: bool = False

    def require_write(self):
        if self.role not in WRITE_ROLES:
            raise ApiError(403, "FORBIDDEN", "Your role does not allow this action.")


def _bearer(request: Request) -> str:
    h = request.headers.get("authorization", "")
    if not h.lower().startswith("bearer ") or len(h) < 12:
        raise ApiError(401, "UNAUTHENTICATED", "A valid bearer token is required.")
    return h[7:].strip()


def _supabase_user(token: str) -> dict:
    now = time.monotonic()
    hit = _cache.get(token)
    if hit and hit[0] > now:
        return hit[1]
    s = get_settings()
    if not s.supabase_url:
        raise ApiError(503, "SERVICE_UNAVAILABLE", "Authentication is not configured.")
    try:
        r = httpx.get(f"{s.supabase_url}/auth/v1/user", timeout=10,
                      headers={"apikey": s.supabase_service_role_key,
                               "Authorization": f"Bearer {token}"})
    except httpx.HTTPError:
        raise ApiError(503, "SERVICE_UNAVAILABLE", "Authentication service unavailable.")
    if r.status_code != 200:
        raise ApiError(401, "UNAUTHENTICATED", "The access token is invalid or expired.")
    user = r.json()
    if len(_cache) > 1000:
        _cache.clear()
    _cache[token] = (now + _CACHE_TTL, user)
    return user


def _provision(db: Session, auth_id: uuid.UUID | None, email: str, firm_name: str,
               slug: str) -> Principal:
    """First sign-in creates the user, a personal workspace firm and an owner membership."""
    user = db.scalar(select(m.User).where(m.User.auth_user_id == auth_id)) if auth_id else \
        db.scalar(select(m.User).where(m.User.email == email, m.User.auth_user_id.is_(None)))
    if user is None:
        user = m.User(auth_user_id=auth_id, email=email)
        db.add(user)
        db.flush()
    mem = db.scalar(select(m.FirmMembership).where(m.FirmMembership.user_id == user.id,
                                                   m.FirmMembership.status == "active")
                    .order_by(m.FirmMembership.id))
    if mem is None:
        firm = db.scalar(select(m.Firm).where(m.Firm.slug == slug))
        if firm is None:
            firm = m.Firm(name=firm_name, slug=slug)
            db.add(firm)
            db.flush()
        mem = m.FirmMembership(firm_id=firm.id, user_id=user.id, role="owner")
        db.add(mem)
    db.commit()
    return Principal(user.id, mem.firm_id, mem.role)


def get_principal(request: Request, db: Session = Depends(get_db)) -> Principal:
    token = _bearer(request)
    demo = get_settings().demo_api_token
    if demo and len(demo) >= 24 and hmac.compare_digest(token, demo):
        p = _provision(db, None, "demo@hisaab-guard.local", "Demo Workspace", "demo-workspace")
        p.is_demo = True
        return p
    u = _supabase_user(token)
    auth_id = uuid.UUID(u["id"])
    email = u.get("email") or f"{auth_id}@users.local"
    return _provision(db, auth_id, email, f"{email.split('@')[0]}'s workspace",
                      f"ws-{auth_id.hex[:16]}")


def get_business(db: Session, p: Principal, business_id: uuid.UUID) -> m.Business:
    b = db.get(m.Business, business_id)
    if b is None or b.firm_id != p.firm_id:  # 404, not 403: don't reveal other tenants
        raise ApiError(404, "NOT_FOUND", "Business not found.")
    return b
