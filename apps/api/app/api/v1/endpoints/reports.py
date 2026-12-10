from datetime import date, datetime, time
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import Page, meta, page_params, paginate
from app.core.exceptions import ApiError, not_implemented
from app.core.security import Principal, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse, ListResponse, ReportStatus
from app.schemas.resources import (
    AiSummary,
    BusinessRef,
    Period,
    RejectedFile,
    ReportCounts,
    ReportDetail,
    ReportNarrative,
    ReportSummary,
)
from app.services import explain as ex
from app.services import narrative

router = APIRouter(prefix="/reports", tags=["reports"])


def _status(run: m.AnalysisRun) -> str:
    return run.status if run.status in ReportStatus.__members__ else "failed"


def _owned(db: Session, p: Principal, report_id: UUID) -> m.Report:
    r = db.get(m.Report, report_id)
    if r is None or r.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Report not found.")
    return r


@router.get("", response_model=ListResponse[ReportSummary])
def list_reports(request: Request, page: Page = Depends(page_params),
                 business_id: UUID | None = None, status: ReportStatus | None = None,
                 date_from: date | None = None, date_to: date | None = None,
                 p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    q = (select(m.Report, m.AnalysisRun, m.Business)
         .join(m.AnalysisRun, m.AnalysisRun.id == m.Report.analysis_run_id)
         .join(m.Business, m.Business.id == m.Report.business_id)
         .where(m.Report.firm_id == p.firm_id))
    if business_id:
        q = q.where(m.Report.business_id == business_id)
    if status:
        q = q.where(m.AnalysisRun.status == status.value)
    if date_from:
        q = q.where(m.Report.created_at >= datetime.combine(date_from, time.min))
    if date_to:
        q = q.where(m.Report.created_at <= datetime.combine(date_to, time.max))
    rows = db.execute(q.order_by(m.Report.created_at.desc(), m.Report.id)
                      .offset(page.offset).limit(page.limit + 1)).all()
    rows, pg = paginate(rows, page)
    return ListResponse(data=[ReportSummary(
        report_id=r.id, business=BusinessRef(business_id=b.id,
                                             name=b.display_name or b.legal_name),
        status=_status(run), created_at=r.created_at) for r, run, b in rows],
        pagination=pg, meta=meta(request))


def _narrative(db: Session, r: m.Report, run: m.AnalysisRun) -> dict:
    docs = db.scalars(select(m.Document)
                      .join(m.AnalysisDocument, m.AnalysisDocument.document_id == m.Document.id)
                      .where(m.AnalysisDocument.analysis_run_id == run.id)
                      .order_by(m.Document.original_filename)).all()
    findings = db.scalars(select(m.Finding).where(m.Finding.analysis_run_id == run.id)).all()
    evidence: dict = {}
    if findings:
        for ev in db.scalars(select(m.FindingEvidence).where(
                m.FindingEvidence.finding_id.in_([f.id for f in findings]))):
            evidence.setdefault(ev.finding_id, ev)  # first evidence row = the primary record
    return narrative.build(r, run, list(docs), list(findings), evidence)


@router.get("/{report_id}", response_model=DataResponse[ReportDetail])
def get_report(request: Request, report_id: UUID, p: Principal = Depends(get_principal),
               db: Session = Depends(get_db)):
    r = _owned(db, p, report_id)
    run = db.get(m.AnalysisRun, r.analysis_run_id)
    b = db.get(m.Business, r.business_id)
    s = r.summary or {}
    docs = db.scalars(select(m.AnalysisDocument.document_id)
                      .where(m.AnalysisDocument.analysis_run_id == run.id)).all()
    ai, ai_ur = s.get("ai_summary"), s.get("ai_summary_ur")
    return DataResponse(data=ReportDetail(
        report_id=r.id, business=BusinessRef(business_id=b.id,
                                             name=b.display_name or b.legal_name),
        status=_status(run), created_at=r.created_at, period=Period(**s.get("period", {})),
        summary=ReportCounts(**{k: s.get(k, 0) for k in ReportCounts.model_fields}),
        data_quality_warnings=s.get("data_quality_warnings", []),
        limitations=s.get("limitations", []), rule_set_version=run.rule_set_version,
        model_run_ids=s.get("model_run_ids", []),
        rejected_files=[RejectedFile(**x) for x in s.get("rejected_files", [])],
        rule_evaluations=s.get("rule_evaluations", {}), pipeline_version=run.pipeline_version,
        document_ids=docs, narrative=ReportNarrative(**_narrative(db, r, run)),
        ai_summary=AiSummary(**ai) if ai else None,
        ai_summary_ur=AiSummary(**ai_ur) if ai_ur else None), meta=meta(request))


@router.post("/{report_id}/summary", response_model=DataResponse[AiSummary])
async def generate_summary(request: Request, report_id: UUID, refresh: bool = False,
                           language: str = Query("en", pattern="^(en|ur)$"),
                           p: Principal = Depends(get_principal),
                           db: Session = Depends(get_db)):
    """Generate (once) the AI executive summary from the deterministic narrative."""
    r = _owned(db, p, report_id)
    key = "ai_summary" if language == "en" else f"ai_summary_{language}"
    cached = (r.summary or {}).get(key)
    if cached and cached.get("status") == "generated" and not refresh:
        return DataResponse(data=AiSummary(**cached), meta=meta(request))
    run = db.get(m.AnalysisRun, r.analysis_run_id)
    facts = _narrative(db, r, run)
    facts.pop("limitations", None)  # boilerplate; keeps the prompt focused on this run
    out = await run_in_threadpool(ex.summarize, facts, language)
    keep = {k: out.get(k) for k in AiSummary.model_fields}
    if out["status"] == "generated":  # never cache a failure; the next view retries
        r.summary = {**(r.summary or {}), key: keep}
        db.commit()
    return DataResponse(data=AiSummary(**keep), meta=meta(request))


@router.get("/{report_id}/export")
def export_report(report_id: UUID, p: Principal = Depends(get_principal),
                  db: Session = Depends(get_db)):
    _owned(db, p, report_id)
    raise not_implemented("Report export")
