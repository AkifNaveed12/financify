"""Private Supabase Storage via REST with the server-side service key."""
import httpx

from app.core.config import get_settings
from app.core.exceptions import ApiError


def _client() -> tuple[httpx.Client, str]:
    s = get_settings()
    if not (s.supabase_url and s.supabase_service_role_key):
        raise ApiError(503, "SERVICE_UNAVAILABLE", "Storage is not configured.")
    k = s.supabase_service_role_key
    return httpx.Client(base_url=f"{s.supabase_url}/storage/v1", timeout=30,
                        headers={"apikey": k, "Authorization": f"Bearer {k}"}), s.storage_bucket


def ensure_bucket() -> None:
    c, b = _client()
    with c:
        r = c.get(f"/bucket/{b}")
        if r.status_code == 200:
            if r.json().get("public"):
                raise RuntimeError(f"Bucket '{b}' is public; documents must be private.")
            return
        r = c.post("/bucket", json={"id": b, "name": b, "public": False,
                                    "file_size_limit": get_settings().max_file_bytes})
        if r.status_code not in (200, 201, 409):
            raise RuntimeError(f"Could not create bucket: HTTP {r.status_code}")


def upload(path: str, data: bytes, mime: str) -> None:
    c, b = _client()
    with c:
        r = c.post(f"/object/{b}/{path}", content=data,
                   headers={"Content-Type": mime, "x-upsert": "false"})
    if r.status_code not in (200, 201):
        raise ApiError(502, "STORAGE_ERROR", "Could not store the file.")


def download(path: str) -> bytes:
    c, b = _client()
    with c:
        r = c.get(f"/object/{b}/{path}")
    if r.status_code != 200:
        raise RuntimeError(f"Could not read stored file: HTTP {r.status_code}")
    return r.content


def signed_url(path: str, expires_in: int = 120) -> str:
    c, b = _client()
    with c:
        r = c.post(f"/object/sign/{b}/{path}", json={"expiresIn": expires_in})
    if r.status_code != 200:
        raise ApiError(502, "STORAGE_ERROR", "Could not create a download link.")
    return f"{get_settings().supabase_url}/storage/v1{r.json()['signedURL']}"


def ping() -> bool:
    try:
        c, b = _client()
        with c:
            return c.get(f"/bucket/{b}").status_code == 200
    except Exception:
        return False
