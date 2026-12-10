
"""Synchronous upload-to-report pipeline (architecture.md §4.2, sync MVP per §7.3).

One analysis_run per upload. Ordering: validate -> store -> extract -> normalize -> rules ->
(ML scoring) -> persist findings -> report. Deterministic results never depend on AI.
"""
import logging
import re
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import Principal
from app.db import models as m
from app.services import storage
from app.services.canonical import EXTRACTION_VERSION, NORMALIZATION_VERSION, Extraction, Record
from app.services.extract_pdf import extract_pdf
from app.services.extract_tabular import extract_tabular
from app.services.files import Incoming, Rejected, classify, expand_zip
from app.services.rules import (
    CATALOG,
    RULE_SET_VERSION,
    Result,
    _key,
    evaluate,
    link_credit_notes,
)

log = logging.getLogger("app.pipeline")
PIPELINE_VERSION = "pipeline-1.0.0"
LIMITATIONS = [
    "The uploaded records may not represent the complete books of the business.",
    "Findings are review signals for a qualified accountant, not legal, tax-compliance or "
    "fraud determinations.",
    "Statistical anomalies are prioritization signals, not proof of non-compliance.",
    "No regulatory source has been verified for these findings; no statutory conclusion is "
    "made.",
]


def _now():
    return datetime.now(UTC)


def _extract(doc: m.Document, item: Incoming, default_ccy: str) -> Extraction:
    s = get_settings()
    key = str(doc.id)
    if item.ext == ".pdf":
        return extract_pdf(item.data, key, s.max_pdf_pages)
    return extract_tabular(item.data, item.filename, key, s.max_sheet_rows, default_ccy)


_RULE_IDS: dict[str, uuid.UUID] = {}


def _sync_rule_catalog(db: Session) -> dict[str, uuid.UUID]:
    """Ensure every catalog rule/version row exists, with one round trip when nothing is new."""
    if len(_RULE_IDS) == len(CATALOG):  # catalog is static per deploy; ids never change
        return _RULE_IDS
    rows = db.execute(select(m.Rule.rule_code, m.Rule.id, m.RuleVersion.version, m.RuleVersion.id)
                      .outerjoin(m.RuleVersion, m.RuleVersion.rule_id == m.Rule.id)
                      .where(m.Rule.rule_code.in_(list(CATALOG)))).all()
    rule_ids = {code: rid for code, rid, _, _ in rows}
    ver_ids = {(code, ver): vid for code, _, ver, vid in rows if vid}
    ids: dict[str, uuid.UUID] = {}
    for rd in CATALOG.values():
        if rd.rule_id not in rule_ids:
            rule = m.Rule(id=uuid.uuid4(), rule_code=rd.rule_id, category=rd.category,
                          name=rd.name, description=rd.description)
            db.add(rule)
            rule_ids[rd.rule_id] = rule.id
        vid = ver_ids.get((rd.rule_id, rd.version))
        if vid is None:
            rv = m.RuleVersion(id=uuid.uuid4(), rule_id=rule_ids[rd.rule_id], version=rd.version,
                               implementation_ref=f"app.services.rules:{rd.rule_id}",
                               configuration={"severity": rd.severity,
                                              "tolerance": "0.01 ROUND_HALF_UP exact"})
            db.flush()  # rules before versions (FK); only on first deploy of a new rule
            db.add(rv)
            vid = rv.id
        ids[rd.rule_id] = vid
    db.flush()
    _RULE_IDS.update(ids)
    return ids


def _persist_record(st: list[list], r: Record, run: m.AnalysisRun, biz: m.Business):
    common = dict(id=r.id, firm_id=biz.firm_id, business_id=biz.id,
                  document_id=uuid.UUID(r.document_key), analysis_run_id=run.id,
                  currency_code=r.currency or biz.currency_code)
    if r.kind == "tax_period":  # period inputs feed rules only; kept in findings evidence
        return
    raw = {"entity": r.entity, "provenance": r.provenance, "warnings": r.warnings,
           "source_status": r.source_status, "source_page": r.source_page,
           "credits_applied": [{"credit_note": n, "date": str(d) if d else None,
                                "amount": str(a) if a is not None else None}
                               for n, d, a in r.credits_applied]}
    if r.kind == "credit_note":
        st[1].append(m.CreditNote(**common, related_invoice_id=r.related_invoice_id,
                            related_invoice_reference=r.related_invoice_number,
                            credit_note_number=r.number, supplier_name=r.supplier_name,
                            customer_name=r.customer_name, issue_date=r.issue_date,
                            subtotal=r.subtotal, tax_total=r.tax_total, total=r.total,
                            reason=r.reason,
                            linkage_status="linked" if r.related_invoice_id else "unresolved",
                            raw_extraction=raw | {"source_sheet": r.source_sheet,
                                                  "source_row": r.source_row,
                                                  "lines": [_line_json(ln) for ln in r.lines]}))
        return
    st[0].append(m.Invoice(**common, invoice_number=r.number, reference=r.reference,
                     supplier_name=r.supplier_name, supplier_identifier=r.supplier_identifier,
                     customer_name=r.customer_name, customer_identifier=r.customer_identifier,
                     issue_date=r.issue_date, due_date=r.due_date, subtotal=r.subtotal,
                     discount_total=r.discount_total, tax_total=r.tax_total, total=r.total,
                     amount_paid_reported=r.amount_paid, outstanding_reported=r.outstanding,
                     source_row=r.source_row, source_sheet=r.source_sheet,
                     status="needs_review" if r.warnings else "validated", raw_extraction=raw))
    for ln in r.lines:
        st[2].append(m.InvoiceItem(firm_id=biz.firm_id, invoice_id=r.id, line_number=ln.line_number,
                             description=ln.description, quantity=ln.quantity,
                             unit_price=ln.unit_price, discount_amount=ln.discount_amount,
                             taxable_amount=ln.net_amount, tax_rate=ln.tax_rate,
                             tax_amount=ln.tax_amount, line_total=ln.line_total,
                             source_page=ln.source_page, source_row=ln.source_row))
    for p in r.payments:
        pay = m.Payment(id=uuid.uuid4(), firm_id=biz.firm_id, business_id=biz.id,
                        document_id=uuid.UUID(r.document_key), payment_date=p.payment_date,
                        currency_code=p.currency, amount=p.amount, payment_method=p.method,
                        counterparty=r.customer_name, status="allocated",
                        external_reference=r.number)
        st[2].append(pay)
        st[3].append(m.PaymentAllocation(firm_id=biz.firm_id, payment_id=pay.id, invoice_id=r.id,
                                   allocated_amount=p.amount, allocation_date=p.payment_date,
                                   allocation_method="source_document"))


def _line_json(ln) -> dict:
    return {k: (str(v) if isinstance(v, Decimal) else v) for k, v in vars(ln).items()
            if k != "raw"}


def _persist_finding(db: Session, res: Result, run, biz, rule_ids, docs_by_id,
                     evidence: list) -> m.Finding:
    r = res.record
    rd = res.rule
    doc_id = uuid.UUID(r.document_key) if r else None
    f = m.Finding(
        id=uuid.uuid4(), firm_id=biz.firm_id, business_id=biz.id, analysis_run_id=run.id,
        source_type="deterministic_rule", category=rd.category, severity=rd.severity,
        title=res.title or rd.name, summary=res.summary, rule_version_id=rule_ids[rd.rule_id],
        document_id=doc_id,
        invoice_id=r.id if r and r.kind == "invoice" else None,
        credit_note_id=r.id if r and r.kind == "credit_note" else None,
        currency_code=r.currency if r else None, expected_value=res.expected,
        observed_value=res.observed, difference=res.difference,
        fingerprint=res.fingerprint(),
        details={"rule_id": rd.rule_id, "rule_version": rd.version,
                 "evaluation_status": res.status, "inputs": res.inputs,
                 "rule_description": rd.description,
                 "calculation": {"expected": _s(res.expected), "observed": _s(res.observed),
                                 "difference": _s(res.difference)}})
    db.add(f)
    for rec in [r] + res.related if r else []:
        doc = docs_by_id.get(rec.document_key)
        evidence.append(m.FindingEvidence(
            finding_id=f.id, document_id=uuid.UUID(rec.document_key),
            evidence_type="source_record", field_name=None, source_page=rec.source_page,
            source_sheet=rec.source_sheet, source_row=rec.source_row,
            source_text=None,
            evidence_payload={"record_kind": rec.kind, "number": rec.number,
                              "filename": doc.original_filename if doc else None}))
    return f


def _s(v):
    return None if v is None else str(v)


def accept_upload(db: Session, p: Principal, biz: m.Business, files: list[tuple[str, bytes]],
                  source_label: str | None, claimed: bool = False):
    """Validate, de-duplicate and store the files, then queue the run for the worker.

    Returns (run, accepted_documents, rejected). When every file is a duplicate nothing is
    persisted (the caller answers 409).
    """
    s = get_settings()
    run = m.AnalysisRun(firm_id=biz.firm_id, business_id=biz.id, initiated_by=p.user_id,
                        # claimed=True: the caller processes it now (no worker may take it)
                        status="running" if claimed else "queued",
                        stage="extracting" if claimed else "queued",
                        heartbeat_at=_now() if claimed else None,
                        pipeline_version=PIPELINE_VERSION,
                        extraction_version=EXTRACTION_VERSION,
                        normalization_version=NORMALIZATION_VERSION,
                        rule_set_version=RULE_SET_VERSION, source_label=source_label,
                        warnings=[])
    db.add(run)
    db.flush()

    docs: list[m.Document] = []
    rejected: list[Rejected] = []
    items: list[Incoming] = []
    for name, data in files[: s.max_files]:
        res = classify(name, data, s.max_file_bytes)
        if isinstance(res, Rejected):
            rejected.append(res)
        elif res.ext == ".zip":
            ok, bad = expand_zip(res, s.max_zip_entries, s.max_zip_uncompressed_bytes,
                                 s.max_file_bytes)
            items += ok
            rejected += bad
        else:
            items.append(res)
    for name, _ in files[s.max_files:]:
        rejected.append(Rejected(name, "TOO_MANY_FILES", f"Only {s.max_files} files per upload."))

    known = set(db.scalars(select(m.Document.sha256).where(m.Document.firm_id == biz.firm_id,
                                                           m.Document.business_id == biz.id)))
    uploads: list[tuple[str, bytes, str]] = []
    for it in items:
        if it.sha256 in known:
            rejected.append(Rejected(it.filename, "DUPLICATE_FILE",
                                     "An identical file was already uploaded for this "
                                     "business."))
            continue
        known.add(it.sha256)
        doc_id = uuid.uuid4()
        path = f"firms/{biz.firm_id}/businesses/{biz.id}/documents/{doc_id}/original{it.ext}"
        uploads.append((path, it.data, it.mime))
        docs.append(m.Document(id=doc_id, firm_id=biz.firm_id, business_id=biz.id,
                               analysis_run_id=run.id, uploaded_by=p.user_id,
                               storage_bucket=s.storage_bucket, storage_path=path,
                               original_filename=it.filename, mime_type=it.mime,
                               file_extension=it.ext, file_size_bytes=len(it.data),
                               sha256=it.sha256, processing_status="uploaded", metadata_={}))
    if not docs and rejected and all(r.code == "DUPLICATE_FILE" for r in rejected):
        db.rollback()  # the endpoint answers 409; an all-duplicate attempt is not a run
        return run, [], rejected
    # shortcut: if the commit below fails, stored objects are orphaned; add a sweep job.
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(lambda u: storage.upload(*u), uploads))
    db.add_all(docs)
    db.flush()
    db.add_all([m.AnalysisDocument(analysis_run_id=run.id, document_id=d.id) for d in docs])
    run.rejected_files = [vars(x) for x in rejected]
    run.progress_total = len(docs)
    db.commit()
    return run, docs, rejected


def _stage(db: Session, run: m.AnalysisRun, stage: str) -> None:
    """Persist progress so GET /jobs shows the real stage; doubles as the worker heartbeat."""
    run.stage = stage
    run.heartbeat_at = _now()
    db.commit()


def process_run(db: Session, run_id: uuid.UUID) -> m.Report:
    """Run extraction, rules, ML and reporting for a queued upload (called by the worker)."""
    run = db.get(m.AnalysisRun, run_id)
    biz = db.get(m.Business, run.business_id)
    docs = db.scalars(select(m.Document)
                      .join(m.AnalysisDocument, m.AnalysisDocument.document_id == m.Document.id)
                      .where(m.AnalysisDocument.analysis_run_id == run.id)
                      .order_by(m.Document.original_filename)).all()
    rejected = [Rejected(**r) for r in (run.rejected_files or [])]
    source_label = run.source_label
    run.progress_done = 0
    _stage(db, run, "extracting")

    paths = [d.storage_path for d in docs]  # read in this thread: sessions aren't thread-safe
    with ThreadPoolExecutor(max_workers=8) as pool:
        blobs = list(pool.map(storage.download, paths))
    accepted: list[tuple[m.Document, Incoming]] = []
    records: list[Record] = []
    for doc, data in zip(docs, blobs):
        it = Incoming(doc.original_filename, data, doc.file_extension, doc.mime_type, doc.sha256)
        accepted.append((doc, it))
        ex = _extract(doc, it, biz.currency_code)
        doc.document_type = ex.document_type
        doc.page_count = ex.page_count
        doc.processing_status = {"completed": "completed",
                                 "completed_with_warnings": "completed",
                                 "needs_review": "needs_review"}.get(ex.status, "failed")
        doc.metadata_ = {"extraction_status": ex.status, "extraction_warnings": ex.warnings,
                         "classification_reason": ex.classification_reason,
                         "extraction_version": EXTRACTION_VERSION, **ex.metadata}
        records += ex.records
        run.progress_done += 1
        if run.progress_done % 5 == 0 or run.progress_done == len(docs):
            _stage(db, run, "extracting")
    _stage(db, run, "reconciling")

    prior_rows = db.execute(
        select(m.Invoice.id, m.Invoice.invoice_number, m.Invoice.supplier_name,
               m.Invoice.currency_code, m.Document.original_filename,
               m.Invoice.raw_extraction["entity"].astext)
        .join(m.Document, m.Document.id == m.Invoice.document_id)
        .where(m.Invoice.firm_id == biz.firm_id, m.Invoice.business_id == biz.id,
               m.Invoice.analysis_run_id != run.id)).all()
    known_inv = {}
    for iid, num, _sup, ccy, _fn, ent in prior_rows:
        if num:
            known_inv.setdefault(_key(num, ent),
                                 Record(kind="invoice", document_key="", number=num, id=iid,
                                        currency=ccy, entity=ent))
    link_credit_notes(records, known_inv)
    results = evaluate(records, [(num, sup, fn, ent) for _, num, sup, _, fn, ent in prior_rows])

    # invoices first: credit notes may reference them by FK
    st: list[list] = [[], [], [], []]
    for r in records:
        _persist_record(st, r, run, biz)
    for stage in st:  # one batched flush per FK level instead of one per row
        db.add_all(stage)
        db.flush()
    rule_ids = _sync_rule_catalog(db)
    docs_by_id = {str(d.id): d for d, _ in accepted}
    seen_fp: set[str] = set()
    findings = []
    evidence: list = []
    for res in results:
        if res.status in ("failed", "needs_review") and res.fingerprint() not in seen_fp:
            seen_fp.add(res.fingerprint())
            findings.append(_persist_finding(db, res, run, biz, rule_ids, docs_by_id, evidence))
    db.flush()
    db.add_all(evidence)

    from app.services.ml import score_run  # local import: keeps ML optional at import time
    ml = score_run(db, run, biz)

    stats: dict[str, dict[str, int]] = {}
    for res in results:
        stats.setdefault(res.rule_id, {}).setdefault(res.status, 0)
        stats[res.rule_id][res.status] += 1
    # why checks could not run, so the report can name the missing inputs
    not_run: dict[str, dict[str, int]] = {}
    for res in results:
        if res.status == "not_evaluated" and res.reason:
            why = re.sub(r"^Line \d+: ", "", res.reason)
            not_run.setdefault(res.rule_id, {}).setdefault(why, 0)
            not_run[res.rule_id][why] += 1
    doc_warnings = [f"{d.original_filename}: {w}" for d, _ in accepted
                    for w in d.metadata_.get("extraction_warnings", [])]
    needs_review_docs = sum(1 for d, _ in accepted if d.processing_status != "completed")
    summary = {
        "documents_processed": len(accepted),
        "invoices_found": sum(1 for r in records if r.kind == "invoice"),
        "credit_notes_found": sum(1 for r in records if r.kind == "credit_note"),
        "tax_periods_found": sum(1 for r in records if r.kind == "tax_period"),
        "entities": sorted({r.entity for r in records if r.entity}),
        "rule_findings": len(findings),
        "statistical_anomalies": ml["anomalies"],
        "documents_needing_review": needs_review_docs,
        "rejected_files": [vars(x) for x in rejected],
        "rule_evaluations": stats,
        "not_evaluated_reasons": not_run,
        "data_quality_warnings": doc_warnings[:200],
        "limitations": LIMITATIONS + ml["limitations"],
        "model_run_ids": ml["model_run_ids"],
        "period": _period(records),
    }
    if not accepted:
        run.status = "failed"
        run.error_summary = "No file could be processed."
    elif needs_review_docs:
        run.status = "needs_review"
    elif doc_warnings or rejected or findings:
        run.status = "completed_with_warnings"
    else:
        run.status = "completed"
    run.stage = run.status
    run.completed_at = _now()
    run.warnings = doc_warnings[:200]
    run.feature_schema_version = ml.get("feature_schema_version")
    report = m.Report(firm_id=biz.firm_id, business_id=biz.id, analysis_run_id=run.id,
                      status="failed" if run.status == "failed" else "generated",
                      title=source_label or f"Analysis {run.created_at or _now():%Y-%m-%d}",
                      summary=summary)
    db.add(report)
    db.commit()
    log.info("run_complete run=%s docs=%d findings=%d status=%s", run.id, len(accepted),
             len(findings), run.status)
    return report


def fail_run(db: Session, run_id: uuid.UUID, message: str) -> None:
    """Terminal failure: keep the run and give the user a report that says what happened."""
    db.rollback()
    run = db.get(m.AnalysisRun, run_id)
    run.status, run.stage = "failed", "failed"
    run.error_summary = message
    run.completed_at = _now()
    if db.scalar(select(m.Report.id).where(m.Report.analysis_run_id == run.id)) is None:
        db.add(m.Report(firm_id=run.firm_id, business_id=run.business_id,
                        analysis_run_id=run.id, status="failed",
                        title=run.source_label or "Analysis failed",
                        summary={"documents_processed": 0,
                                 "rejected_files": run.rejected_files or [],
                                 "limitations": LIMITATIONS,
                                 "data_quality_warnings": [message]}))
    db.commit()


def _period(records: list[Record]) -> dict:
    ds = [r.issue_date for r in records if r.issue_date and r.kind != "tax_period"]
    return {"start_date": str(min(ds)) if ds else None, "end_date": str(max(ds)) if ds else None}
