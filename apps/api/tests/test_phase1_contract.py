import json
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"
    assert r.headers["X-Request-ID"].startswith("req_")


def test_request_id_echoed_only_if_safe():
    assert client.get("/health", headers={"X-Request-ID": "abc-123"}).headers[
        "X-Request-ID"] == "abc-123"
    assert client.get("/health", headers={"X-Request-ID": "bad id<script>"}).headers[
        "X-Request-ID"].startswith("req_")


def test_protected_endpoints_require_bearer_token():
    for path in ["/api/v1/businesses", "/api/v1/documents", "/api/v1/invoices",
                 "/api/v1/findings", "/api/v1/reports", f"/api/v1/reports/{uuid4()}"]:
        r = client.get(path)
        assert r.status_code == 401, path
        assert r.json()["error"]["code"] == "UNAUTHENTICATED" and r.json()["error"]["request_id"]


def test_validation_errors_use_envelope():
    from app.core.security import Principal, get_principal
    from app.db.session import get_db
    app.dependency_overrides[get_principal] = lambda: Principal(uuid4(), uuid4(), "owner")
    app.dependency_overrides[get_db] = lambda: None
    try:
        r = client.get("/api/v1/businesses?limit=500")
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 422 and r.json()["error"]["code"] == "VALIDATION_ERROR"
    assert r.json()["error"]["details"][0]["field"] == "limit"


def test_unknown_route_is_404_envelope():
    r = client.get("/api/v1/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "NOT_FOUND"


def test_money_serializes_as_decimal_string_and_null_stays_null():
    from decimal import Decimal

    from app.schemas.resources import InvoiceSummary
    inv = InvoiceSummary(invoice_id=uuid4(), document_id=uuid4(), currency="PKR",
                         total_amount=Decimal("116000.10"), extraction_status="completed")
    d = json.loads(inv.model_dump_json())
    assert d["total_amount"] == "116000.10" and d["subtotal"] is None


def test_db_url_with_raw_at_sign_in_password_is_encoded():
    from app.core.config import normalize_db_url
    u = normalize_db_url("postgresql://postgres:fake@pw@db.x.supabase.co:5432/postgres")
    assert u == "postgresql+psycopg://postgres:fake%40pw@db.x.supabase.co:5432/postgres"


def test_openapi_snapshot_is_current():
    snap = Path(__file__).resolve().parents[3] / "packages" / "contracts" / "openapi.json"
    assert json.loads(snap.read_text()) == json.loads(json.dumps(app.openapi(), sort_keys=True)), \
        "run: python scripts/export_openapi.py"
