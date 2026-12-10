"""End-to-end against the configured Supabase DB + storage. Each run uses two fresh firms
and deletes everything it created. Skipped when DATABASE_URL is not configured."""
import io
import uuid
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import exc as sa_exc
from sqlalchemy import text

from app.core.config import get_settings
from app.core.security import Principal, get_principal
from app.main import app
from app.services import worker

pytestmark = pytest.mark.skipif(not get_settings().database_url, reason="no DATABASE_URL")
FX = Path(__file__).parent / "fixtures"


@pytest.fixture(scope="module")
def env():
    from sqlalchemy.orm import Session

    from app.db import models as m
    from app.db.session import get_engine

    tag = uuid.uuid4().hex[:8]
    with Session(get_engine()) as db:
        ps = []
        for name in ("a", "b"):
            f = m.Firm(name=f"pytest-{name}", slug=f"pytest-{tag}-{name}")
            u = m.User(email=f"pytest-{tag}-{name}@test.local")
            db.add_all([f, u])
            db.flush()
            db.add(m.FirmMembership(firm_id=f.id, user_id=u.id, role="owner"))
            ps.append(Principal(u.id, f.id, "owner"))
        db.commit()
    current = {"p": ps[0]}
    app.dependency_overrides[get_principal] = lambda: current["p"]
    yield TestClient(app), current, ps
    app.dependency_overrides.clear()
    _cleanup(get_engine(), [p.firm_id for p in ps], [p.user_id for p in ps])


def _cleanup(engine, firms, users):
    from app.services.storage import _client
    with engine.begin() as c:
        paths = [r[0] for r in c.execute(text(
            "select storage_path from app.documents where firm_id = any(:f)"), {"f": firms})]
        c.execute(text("alter table app.review_actions disable trigger "
                       "review_actions_append_only"))
        for t in ("review_actions", "reports", "finding_evidence", "findings", "model_runs",
                  "payment_allocations", "payments", "invoice_items", "credit_notes",
                  "invoices", "analysis_documents", "documents", "analysis_runs",
                  "businesses", "firm_memberships"):
            col = "finding_id in (select id from app.findings where firm_id = any(:f))" \
                if t == "finding_evidence" else (
                "analysis_run_id in (select id from app.analysis_runs where firm_id = any(:f))"
                if t == "analysis_documents" else "firm_id = any(:f)")
            c.execute(text(f"delete from app.{t} where {col}"), {"f": firms})
        c.execute(text("alter table app.review_actions enable trigger "
                       "review_actions_append_only"))
        c.execute(text("delete from app.firms where id = any(:f)"), {"f": firms})
        c.execute(text("delete from app.users where id = any(:u)"), {"u": users})
    if paths:
        cl, b = _client()
        with cl:
            cl.request("DELETE", f"/object/{b}", json={"prefixes": paths})


def _finish(client, job_id, firm_id) -> dict:
    """Run our firm's queue, then wait for the job to end: the deployed worker shares this
    database and may already have picked the job up."""
    import time
    worker.drain([firm_id])
    for _ in range(120):
        job = client.get(f"/api/v1/jobs/{job_id}").json()["data"]
        if job["status"] in ("completed", "completed_with_warnings", "needs_review", "failed"):
            return job
        time.sleep(1)
    raise AssertionError(f"job {job_id} did not finish")


def _zip(entries: dict) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for n, d in entries.items():
            z.writestr(n, d)
    return buf.getvalue()


def test_full_flow_and_tenant_isolation(env, monkeypatch):
    client, current, (pa, pb) = env
    r = client.post("/api/v1/businesses", json={"name": "Pytest Traders", "sector": "services"})
    assert r.status_code == 201, r.text
    biz = r.json()["data"]["business_id"]

    inv31 = (FX / "INV-2026-27-00031.pdf").read_bytes()
    cn03 = (FX / "CN-2026-27-00003.pdf").read_bytes()
    # credit note arrives before its invoice: persistence order must not depend on input order
    files = [("files", ("batch.zip", _zip({"CN-2026-27-00003.pdf": cn03,
                                           "../evil.pdf": cn03}), "application/zip")),
             ("files", ("INV-2026-27-00031.pdf", inv31, "application/pdf")),
             ("files", ("notes.txt", b"hello", "text/plain"))]
    r = client.post("/api/v1/uploads", data={"business_id": biz}, files=files)
    assert r.status_code == 202, r.text
    up = r.json()["data"]
    assert up["job_id"] == up["upload_id"] and up["report_id"] is None
    assert up["status"] == "queued"
    job = client.get(f"/api/v1/jobs/{up['job_id']}").json()["data"]
    assert job["status"] == "queued" and job["progress"] == {"completed_units": 0,
                                                             "total_units": 2}
    job = _finish(client, up["job_id"], pa.firm_id)
    assert job["status"] == "completed_with_warnings" and job["report_id"]
    assert job["progress"] == {"completed_units": 2, "total_units": 2}
    up["report_id"] = job["report_id"]
    assert len(up["accepted_files"]) == 2
    assert {x["code"] for x in up["rejected_files"]} == {"INVALID_ARCHIVE",
                                                          "UNSUPPORTED_FILE_TYPE"}

    rep = client.get(f"/api/v1/reports/{up['report_id']}").json()["data"]
    assert rep["summary"]["invoices_found"] == 1 and rep["summary"]["credit_notes_found"] == 1
    assert rep["rule_evaluations"]["CN_APPLIED_001"] == {"passed": 1}
    assert rep["limitations"] and rep["pipeline_version"]
    assert len(rep["document_ids"]) == 2

    invs = client.get("/api/v1/invoices", params={"business_id": biz}).json()["data"]
    assert invs[0]["total_amount"] == "131200.00" and invs[0]["credit_applied"] == "4950.00"
    det = client.get(f"/api/v1/invoices/{invs[0]['invoice_id']}").json()["data"]
    assert len(det["line_items"]) == 2 and det["credit_notes"][0]["linkage_status"] == "linked"

    docs = client.get("/api/v1/documents", params={"upload_id": up["upload_id"]}).json()
    assert {d["document_type"] for d in docs["data"]} == {"invoice", "credit_note"}
    dl = client.get(f"/api/v1/documents/{docs['data'][0]['document_id']}/download").json()
    assert "token=" in dl["data"]["url"] and dl["data"]["expires_in"] == 120

    # duplicate upload is rejected with 409
    r = client.post("/api/v1/uploads", data={"business_id": biz},
                    files=[("files", ("again.pdf", inv31, "application/pdf"))])
    assert r.status_code == 409 and r.json()["error"]["code"] == "DUPLICATE_UPLOAD"
    reps = client.get("/api/v1/reports", params={"business_id": biz}).json()["data"]
    assert len(reps) == 1, "a rejected duplicate upload must not create a report"

    # a tampered invoice in a CSV produces persisted, traceable findings
    csv = (b"Invoice #,Type,Date,Due Date,Customer,net_pkr,tax_pkr,total_pkr,balance_due_pkr\n"
           b"INV-T-1,Sale Invoice,01 Oct 2026,30 Sep 2026,ACME,1000,160,1200,1200\n")
    r = client.post("/api/v1/uploads", data={"business_id": biz},
                    files=[("files", ("ledger.csv", csv, "text/csv"))])
    assert r.status_code == 202
    rid = _finish(client, r.json()["data"]["job_id"], pa.firm_id)["report_id"]
    fs = client.get("/api/v1/findings", params={"report_id": rid}).json()["data"]
    rules = {f["rule_id"]: f for f in fs}
    assert rules["ARITH_TOTAL_001"]["expected_value"] == "1160.00"
    assert rules["ARITH_TOTAL_001"]["difference"] == "40.00"
    assert "DATE_ORDER_001" in rules
    fd = client.get(f"/api/v1/findings/{rules['ARITH_TOTAL_001']['finding_id']}").json()["data"]
    assert fd["evidence"][0]["source_row"] == 2 and fd["evidence"][0]["source_sheet"] == "csv"
    # the invoice list shows the open finding and where the row came from
    t1 = next(i for i in client.get("/api/v1/invoices", params={"business_id": biz}).json()["data"]
              if i["invoice_number"] == "INV-T-1")
    assert t1["reconciliation_status"] == "has_findings" and t1["source_row"] == 2
    ddoc = client.get(f"/api/v1/documents/{fd['document_id']}").json()["data"]
    assert [(x["kind"], x["number"], x["has_open_findings"]) for x in ddoc["records"]] == [
        ("invoice", "INV-T-1", True)]
    assert ddoc["sheets"][0]["role"] == "invoices"
    assert fd["rule_version"] == "1.0.0" and fd["calculation"]["difference"] == "40.00"

    # the report reads as plain language, points at the row, and says what could not run
    n = client.get(f"/api/v1/reports/{rid}").json()["data"]["narrative"]
    assert n["headline"].startswith("2 issues need review")
    total = next(i for i in n["issues"] if "Total does not equal" in i["title"])
    assert total["where"] == "ledger.csv, row 2" and total["difference"] == "PKR 40.00"
    checks = {c["rule_id"]: c for c in n["checks"]}
    assert checks["ARITH_TOTAL_001"]["outcome"] == "issues"
    assert checks["PAY_PAID_001"]["outcome"] == "not_run"
    assert checks["PAY_PAID_001"]["not_run_reasons"][0]["reason"] == "Amount paid not stated"
    assert any(x.startswith("Payments sum to amount paid: not checked") for x in n["not_checked"])

    # review: dismissal needs a reason; history is recorded
    fid = rules["ARITH_TOTAL_001"]["finding_id"]
    assert client.post(f"/api/v1/findings/{fid}/review",
                       json={"action": "dismiss"}).status_code == 422
    r = client.post(f"/api/v1/findings/{fid}/review",
                    json={"action": "dismiss", "reason": "Rounding agreed with client."})
    assert r.json()["data"]["status"] == "dismissed"

    # explanations: provider output validated; failure keeps findings intact
    from app.services import explain as ex
    monkeypatch.setattr(ex, "providers", lambda: [])
    r = client.post(f"/api/v1/reports/{rid}/summary")
    assert r.status_code == 200 and r.json()["data"]["status"] == "unavailable"
    assert client.get(f"/api/v1/reports/{rid}").json()["data"]["ai_summary"] is None
    r = client.post(f"/api/v1/analysis/{rid}/explanations", json={"finding_ids": [fid]})
    assert r.status_code == 200 and r.json()["data"][0]["status"] == "unavailable"
    fd = client.get(f"/api/v1/findings/{fid}").json()["data"]
    assert fd["expected_value"] == "1160.00" and fd["review_history"][0]["action"] == "dismiss"

    # --- tenant B sees nothing of tenant A ---
    current["p"] = pb
    for path in (f"/api/v1/businesses/{biz}", f"/api/v1/reports/{rid}",
                 f"/api/v1/findings/{fid}", f"/api/v1/invoices/{invs[0]['invoice_id']}",
                 f"/api/v1/documents/{docs['data'][0]['document_id']}",
                 f"/api/v1/documents/{docs['data'][0]['document_id']}/download",
                 f"/api/v1/uploads/{up['upload_id']}", f"/api/v1/jobs/{up['job_id']}"):
        assert client.get(path).status_code == 404, path
    assert client.post(f"/api/v1/findings/{fid}/review",
                       json={"action": "accept"}).status_code == 404
    assert client.post("/api/v1/uploads", data={"business_id": biz},
                       files=[("files", ("x.csv", csv, "text/csv"))]).status_code == 404
    for path in ("/api/v1/businesses", "/api/v1/findings", "/api/v1/invoices",
                 "/api/v1/reports", "/api/v1/documents"):
        assert client.get(path).json()["data"] == [], path
    current["p"] = Principal(pa.user_id, pa.firm_id, "viewer")
    assert client.post("/api/v1/businesses", json={"name": "x"}).status_code == 403
    current["p"] = pa


def test_rls_blocks_anonymous_role():
    from app.db.session import get_engine
    with get_engine().connect() as c:
        c.execute(text("set local role anon"))
        with pytest.raises(sa_exc.DBAPIError):
            c.execute(text("select count(*) from app.businesses")).scalar()


def test_failed_processing_ends_as_failed_job_with_report(env, monkeypatch):
    client, current, (pa, _) = env
    biz_id = client.post("/api/v1/businesses", json={"name": "Crash Co"}).json()["data"][
        "business_id"]
    from sqlalchemy.orm import Session

    from app.db import models as m
    from app.db.session import get_engine
    from app.services import pipeline

    def boom(*a, **k):
        raise RuntimeError("extractor crashed")
    monkeypatch.setattr(pipeline, "_extract", boom)
    csv = b"Invoice #,Date,net_pkr,tax_pkr,total_pkr\nINV-X-1,01 Oct 2026,100,16,116\n"
    # created already claimed (running, fresh heartbeat) so the deployed worker never takes it
    with Session(get_engine()) as db:
        run, docs, _ = pipeline.accept_upload(db, pa, db.get(m.Business, biz_id),
                                              [("crash.csv", csv)], None, claimed=True)
        rid = run.id
    worker.process_claimed(rid)
    job = client.get(f"/api/v1/jobs/{rid}").json()["data"]
    assert job["status"] == "failed" and job["error"]["code"] == "PROCESSING_FAILED"
    assert "extractor crashed" not in job["error"]["message"]  # no internals leak
    rep = client.get(f"/api/v1/reports/{job['report_id']}").json()["data"]
    assert rep["status"] == "failed"


def test_portfolio_orders_clients_by_open_findings(env):
    client, current, (pa, pb) = env
    current["p"] = pa
    biz = client.post("/api/v1/businesses", json={"name": "Portfolio Co"}).json()["data"]
    csv = (b"Invoice #,Date,net_pkr,tax_pkr,total_pkr\n"
           b"INV-P-1,01 Oct 2026,1000,160,1200\nINV-P-2,02 Oct 2026,500,80,580\n")
    r = client.post("/api/v1/uploads", data={"business_id": biz["business_id"]},
                    files=[("files", ("p.csv", csv, "text/csv"))])
    _finish(client, r.json()["data"]["job_id"], pa.firm_id)

    d = client.get("/api/v1/portfolio").json()["data"]
    mine = next(b for b in d["businesses"] if b["business_id"] == biz["business_id"])
    assert mine["open_findings"]["high"] >= 1 and mine["documents"] == 1
    assert mine["latest_report"]["invoices_found"] == 2 and mine["latest_report"]["checks_total"]
    assert d["businesses"][0]["open_findings"]["high"] >= 1  # most urgent client first
    assert d["open_findings"]["total"] == sum(b["open_findings"]["total"] for b in d["businesses"])
    # severity sort is by importance, not alphabetical
    sev = [f["severity"] for f in client.get("/api/v1/findings",
                                             params={"sort": "severity"}).json()["data"]]
    rank = {"high": 0, "medium": 1, "low": 2}
    assert sev == sorted(sev, key=rank.get)
    current["p"] = pb
    assert client.get("/api/v1/portfolio").json()["data"]["businesses"] == []
    current["p"] = pa
