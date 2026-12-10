from datetime import date, datetime, time
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import case, select
from sqlalchemy.orm import Session

from app.api.deps import Page, meta, page_params, paginate
from app.core.exceptions import ApiError
from app.core.security import Principal, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import (
    DataResponse,
    FindingCategory,
    FindingSourceType,
    FindingStatus,
    ListResponse,
    Severity,
)
from app.schemas.resources import (
    EvidenceRef,
    Explanation,
    Finding,
    FindingDetail,
    ReviewRequest,
    ReviewResult,
)

router = APIRouter(prefix="/findings", tags=["findings"])
# severity sorts by importance, not alphabetically (which would put "low" before "medium")
_SEVERITY_RANK = case({"high": 0, "medium": 1, "low": 2}, value=m.Finding.severity, else_=3)
SORTS = {"created_at": m.Finding.created_at.desc(),
         "severity": (_SEVERITY_RANK, m.Finding.created_at.desc())}
TRANSITIONS = {"mark_reviewed": "reviewed", "accept": "accepted", "dismiss": "dismissed",
               "resolve": "resolved"}


def report_ids(db: Session, run_ids: set) -> dict:
    if not run_ids:
        return {}
    return dict(db.execute(select(m.Report.analysis_run_id, m.Report.id)
                           .where(m.Report.analysis_run_id.in_(run_ids))).all())


def base(f: m.Finding, report_id) -> dict:
    d = f.details or {}
    return dict(finding_id=f.id, report_id=report_id, business_id=f.business_id,
                document_id=f.document_id, category=f.category, source_type=f.source_type,
                rule_id=d.get("rule_id"), rule_version=d.get("rule_version"),
                model_run_id=f.model_run_id, severity=f.severity, title=f.title,
                summary=f.summary, expected_value=f.expected_value,
                observed_value=f.observed_value, difference=f.difference,
                currency=f.currency_code, status=f.status, created_at=f.created_at)


def owned(db: Session, p: Principal, finding_id: UUID) -> m.Finding:
    f = db.get(m.Finding, finding_id)
    if f is None or f.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Finding not found.")
    return f


@router.get("", response_model=ListResponse[Finding])
def list_findings(request: Request, page: Page = Depends(page_params),
                  business_id: UUID | None = None, report_id: UUID | None = None,
                  document_id: UUID | None = None, category: FindingCategory | None = None,
                  source_type: FindingSourceType | None = None,
                  severity: Severity | None = None, status: FindingStatus | None = None,
                  date_from: date | None = None, date_to: date | None = None,
                  sort: str = Query("created_at", pattern="^(created_at|severity)$"),
                  p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    q = select(m.Finding).where(m.Finding.firm_id == p.firm_id)
    if business_id:
        q = q.where(m.Finding.business_id == business_id)
    if report_id:
        rep = db.get(m.Report, report_id)
        if rep is None or rep.firm_id != p.firm_id:
            raise ApiError(404, "NOT_FOUND", "Report not found.")
        q = q.where(m.Finding.analysis_run_id == rep.analysis_run_id)
    for col, val in ((m.Finding.document_id, document_id), (m.Finding.category, category),
                     (m.Finding.source_type, source_type), (m.Finding.severity, severity),
                     (m.Finding.status, status)):
        if val is not None:
            q = q.where(col == (val.value if hasattr(val, "value") else val))
    if date_from:
        q = q.where(m.Finding.created_at >= datetime.combine(date_from, time.min))
    if date_to:
        q = q.where(m.Finding.created_at <= datetime.combine(date_to, time.max))
    order = SORTS[sort] if isinstance(SORTS[sort], tuple) else (SORTS[sort],)
    rows = db.scalars(q.order_by(*order, m.Finding.id).offset(page.offset)
                      .limit(page.limit + 1)).all()
    rows, pg = paginate(rows, page)
    reps = report_ids(db, {f.analysis_run_id for f in rows})
    return ListResponse(data=[Finding(**base(f, reps.get(f.analysis_run_id))) for f in rows],
                        pagination=pg, meta=meta(request))


def detail(db: Session, f: m.Finding) -> FindingDetail:
    d = f.details or {}
    ev = db.scalars(select(m.FindingEvidence).where(m.FindingEvidence.finding_id == f.id)).all()
    hist = db.scalars(select(m.ReviewAction).where(m.ReviewAction.finding_id == f.id)
                      .order_by(m.ReviewAction.created_at)).all()
    ex = d.get("explanation")
    return FindingDetail(
        **base(f, report_ids(db, {f.analysis_run_id}).get(f.analysis_run_id)),
        evidence=[EvidenceRef(document_id=e.document_id, field_name=e.field_name,
                              source_page=e.source_page, source_sheet=e.source_sheet,
                              source_row=e.source_row, source_text=e.source_text) for e in ev],
        calculation=d.get("calculation"), inputs=d.get("inputs"),
        rule_description=d.get("rule_description"), anomaly_score=d.get("anomaly_score"),
        score_type=d.get("score_type"),
        model_details={k: d[k] for k in ("month", "features", "largest_deviations",
                                         "threshold") if k in d} or None,
        explanation_status=ex["status"] if ex else "not_requested",
        explanation=Explanation(**ex) if ex else None,
        explanation_ur=Explanation(**d["explanation_ur"]) if d.get("explanation_ur") else None,
        review_history=[{"review_event_id": str(h.id), "action": h.action,
                         "prior_status": h.prior_status, "new_status": h.new_status,
                         "reason": h.reason, "note": h.note,
                         "created_at": h.created_at.isoformat()} for h in hist])


@router.get("/{finding_id}", response_model=DataResponse[FindingDetail])
def get_finding(request: Request, finding_id: UUID, p: Principal = Depends(get_principal),
                db: Session = Depends(get_db)):
    return DataResponse(data=detail(db, owned(db, p, finding_id)), meta=meta(request))


@router.post("/{finding_id}/review", response_model=DataResponse[ReviewResult])
def review(request: Request, finding_id: UUID, body: ReviewRequest,
           p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    p.require_write()
    f = owned(db, p, finding_id)
    if body.action.value == "dismiss" and not (body.reason or "").strip():
        raise ApiError(422, "VALIDATION_ERROR", "A reason is required to dismiss a finding.",
                       [{"field": "reason", "issue": "Required for dismissal."}])
    prior, new = f.status, TRANSITIONS[body.action.value]
    ra = m.ReviewAction(firm_id=p.firm_id, finding_id=f.id, reviewer_id=p.user_id,
                        action=body.action.value, prior_status=prior, new_status=new,
                        reason=body.reason, note=body.note)
    db.add(ra)
    f.status = new
    db.commit()
    return DataResponse(data=ReviewResult(finding_id=f.id, review_event_id=ra.id,
                                          prior_status=prior, status=new), meta=meta(request))
