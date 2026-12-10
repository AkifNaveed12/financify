"""Firm-wide view for the dashboard: one row per client business, ordered by what needs
attention. Aggregated in SQL; numbers come from stored findings and report summaries only."""
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import meta
from app.core.security import Principal, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse, UtcDateTime

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


class OpenFindings(BaseModel):
    high: int = 0
    medium: int = 0
    low: int = 0
    total: int = 0


class LatestReport(BaseModel):
    report_id: UUID
    created_at: UtcDateTime
    status: str
    invoices_found: int = 0
    credit_notes_found: int = 0
    checks_ran: int = 0
    checks_total: int = 0


class PortfolioBusiness(BaseModel):
    business_id: UUID
    name: str
    open_findings: OpenFindings
    latest_report: LatestReport | None = None
    documents: int = 0
    last_upload_at: UtcDateTime | None = None


class Portfolio(BaseModel):
    businesses: list[PortfolioBusiness]
    open_findings: OpenFindings


def _coverage(summary: dict) -> tuple[int, int]:
    evals = summary.get("rule_evaluations") or {}
    ran = sum(1 for c in evals.values() if any(v for k, v in c.items() if k != "not_evaluated"))
    return ran, len(evals)


@router.get("", response_model=DataResponse[Portfolio])
def get_portfolio(request: Request, p: Principal = Depends(get_principal),
                  db: Session = Depends(get_db)):
    firm = p.firm_id
    bizs = db.scalars(select(m.Business).where(m.Business.firm_id == firm)).all()
    open_rows = db.execute(
        select(m.Finding.business_id, m.Finding.severity, func.count())
        .where(m.Finding.firm_id == firm, m.Finding.status == "needs_review")
        .group_by(m.Finding.business_id, m.Finding.severity)).all()
    docs = dict(db.execute(
        select(m.Document.business_id, func.count()).where(m.Document.firm_id == firm)
        .group_by(m.Document.business_id)).all())
    last_up = dict(db.execute(
        select(m.AnalysisRun.business_id, func.max(m.AnalysisRun.created_at))
        .where(m.AnalysisRun.firm_id == firm).group_by(m.AnalysisRun.business_id)).all())
    newest = (select(m.Report.business_id, func.max(m.Report.created_at).label("at"))
              .where(m.Report.firm_id == firm).group_by(m.Report.business_id).subquery())
    latest = (select(m.Report, m.AnalysisRun.status)
              .join(m.AnalysisRun, m.AnalysisRun.id == m.Report.analysis_run_id)
              .join(newest, (newest.c.business_id == m.Report.business_id)
                    & (newest.c.at == m.Report.created_at))
              .where(m.Report.firm_id == firm))
    reports = {r.business_id: (r, st) for r, st in db.execute(latest).all()}

    counts: dict = {}
    for bid, sev, n in open_rows:
        counts.setdefault(bid, {})[sev] = n
    total = OpenFindings()
    rows = []
    for b in bizs:
        c = counts.get(b.id, {})
        of = OpenFindings(high=c.get("high", 0), medium=c.get("medium", 0), low=c.get("low", 0),
                          total=sum(c.values()))
        for k in ("high", "medium", "low", "total"):
            setattr(total, k, getattr(total, k) + getattr(of, k))
        lr = None
        if b.id in reports:
            r, st = reports[b.id]
            s = r.summary or {}
            ran, of_total = _coverage(s)
            lr = LatestReport(report_id=r.id, created_at=r.created_at, status=st,
                              invoices_found=s.get("invoices_found", 0),
                              credit_notes_found=s.get("credit_notes_found", 0),
                              checks_ran=ran, checks_total=of_total)
        rows.append(PortfolioBusiness(business_id=b.id, name=b.display_name or b.legal_name,
                                      open_findings=of, latest_report=lr,
                                      documents=docs.get(b.id, 0),
                                      last_upload_at=last_up.get(b.id)))
    # what needs attention first: high, then medium, then low; then most recent activity
    rows.sort(key=lambda x: (-x.open_findings.high, -x.open_findings.medium,
                             -x.open_findings.low, -(x.last_upload_at.timestamp()
                                                     if x.last_upload_at else 0)))
    return DataResponse(data=Portfolio(businesses=rows, open_findings=total), meta=meta(request))
