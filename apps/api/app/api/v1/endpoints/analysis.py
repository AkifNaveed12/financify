from uuid import UUID

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.deps import meta
from app.core.exceptions import ApiError
from app.core.security import Principal, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse
from app.schemas.resources import ExplanationRequest, ExplanationResultItem
from app.services.explain import explain

router = APIRouter(prefix="/analysis", tags=["analysis"])


def _evidence(f: m.Finding) -> dict:
    d = f.details or {}
    return {"finding_id": str(f.id), "title": f.title, "summary": f.summary,
            "category": f.category, "source_type": f.source_type,
            "severity_meaning": "review priority only",
            "expected": str(f.expected_value) if f.expected_value is not None else None,
            "observed": str(f.observed_value) if f.observed_value is not None else None,
            "difference": str(f.difference) if f.difference is not None else None,
            "currency": f.currency_code, "rule_description": d.get("rule_description"),
            "inputs": d.get("inputs"), "model_evidence": {
                k: d[k] for k in ("month", "anomaly_score", "largest_deviations") if k in d}}


@router.post("/{report_id}/explanations",
             response_model=DataResponse[list[ExplanationResultItem]])
async def explanations(request: Request, report_id: UUID, body: ExplanationRequest,
                       p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    """Generated inline (200). Deterministic findings are never altered; if both providers
    fail or output is rejected, each item reports status 'unavailable'."""
    rep = db.get(m.Report, report_id)
    if rep is None or rep.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Report not found.")
    ids = list(dict.fromkeys(body.finding_ids))
    findings = db.scalars(select(m.Finding).where(
        m.Finding.id.in_(ids), m.Finding.analysis_run_id == rep.analysis_run_id)).all()
    if len(findings) != len(ids):
        raise ApiError(422, "VALIDATION_ERROR", "Some findings do not belong to this report.",
                       [{"field": "finding_ids", "issue": "Unknown for this report."}])
    result = await run_in_threadpool(explain, [_evidence(f) for f in findings], body.language)
    out = []
    for f in findings:
        item = result["items"].get(str(f.id))
        ex = {"status": "generated" if item else "unavailable", "language": body.language,
              "prompt_version": result["prompt_version"], "regulatory_sources": [],
              "provider": result.get("provider") if item else None,
              "model": result.get("model") if item else None,
              "generated_at": result.get("generated_at") if item else None,
              **({k: item[k] for k in ("explanation", "evidence_summary",
                                       "recommended_checks")} if item else {})}
        key = "explanation" if body.language == "en" else f"explanation_{body.language}"
        f.details = {**(f.details or {}), key: ex,
                     "explanation_attempts": result["attempts"][-4:]}
        out.append(ExplanationResultItem(finding_id=f.id, **ex))
    db.commit()
    return DataResponse(data=out, meta=meta(request))
