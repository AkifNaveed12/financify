import json
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.headers["X-Request-ID"].startswith("req_")


def test_ready_reports_unconfigured_dependencies_as_503(monkeypatch):
    from app.core import config
    monkeypatch.setattr(config.get_settings(), "database_url", "")
    r = client.get("/ready")
    assert r.status_code == 503
    assert r.json()["checks"]["database"] == "not_configured"


def test_request_id_echoed_only_if_safe():
    assert client.get("/health", headers={"X-Request-ID": "abc-123"}).headers[
        "X-Request-ID"] == "abc-123"
    assert client.get("/health", headers={"X-Request-ID": "bad id<script>"}).headers[
        "X-Request-ID"].startswith("req_")


def test_unfinished_endpoints_return_501_envelope_not_fake_data():
    for path in ["/api/v1/businesses", "/api/v1/documents", "/api/v1/invoices",
                 "/api/v1/findings", "/api/v1/reports", f"/api/v1/reports/{uuid4()}"]:
        r = client.get(path)
        assert r.status_code == 501, path
        err = r.json()["error"]
        assert err["code"] == "NOT_IMPLEMENTED" and err["request_id"]


def test_validation_errors_use_envelope():
    r = client.get("/api/v1/businesses?limit=500")
    assert r.status_code == 422
    body = r.json()["error"]
    assert body["code"] == "VALIDATION_ERROR"
    assert body["details"][0]["field"] == "limit"
    assert client.get("/api/v1/reports/not-a-uuid").status_code == 422


def test_unknown_route_is_404_envelope():
    r = client.get("/api/v1/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "NOT_FOUND"


def test_business_create_rejects_unknown_fields_like_firm_id():
    r = client.post("/api/v1/businesses", json={"name": "X", "firm_id": str(uuid4())})
    assert r.status_code == 422


def test_money_serializes_as_decimal_string_and_null_stays_null():
    from decimal import Decimal

    from app.schemas.resources import InvoiceSummary
    inv = InvoiceSummary(invoice_id=uuid4(), document_id=uuid4(), currency="PKR",
                         total_amount=Decimal("116000.10"), extraction_status="completed")
    d = json.loads(inv.model_dump_json())
    assert d["total_amount"] == "116000.10" and d["subtotal"] is None


def test_openapi_snapshot_is_current():
    snap = Path(__file__).resolve().parents[3] / "packages" / "contracts" / "openapi.json"
    assert json.loads(snap.read_text()) == json.loads(json.dumps(app.openapi(), sort_keys=True)), \
        "run: python scripts/export_openapi.py"
