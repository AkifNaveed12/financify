from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import meta
from app.core.config import get_settings
from app.core.exceptions import ApiError
from app.core.security import Principal, get_business, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse
from app.schemas.resources import AcceptedFile, RejectedFile, UploadResult
from app.services.pipeline import run_upload

router = APIRouter(tags=["uploads"])


async def _read_bounded(f: UploadFile, limit: int) -> bytes:
    data = await f.read(limit + 1)  # never read more than the limit + 1 byte
    return data


def _result(run: m.AnalysisRun, report: m.Report | None, docs: list[m.Document],
            rejected: list[dict]) -> UploadResult:
    return UploadResult(
        upload_id=run.id, job_id=None, report_id=report.id if report else None,
        status=run.status,
        accepted_files=[AcceptedFile(file_id=d.id, filename=d.original_filename,
                                     size_bytes=d.file_size_bytes, sha256=d.sha256)
                        for d in docs],
        rejected_files=[RejectedFile(**r) for r in rejected], created_at=run.created_at)


@router.post("/uploads", response_model=DataResponse[UploadResult])
async def create_upload(request: Request, files: list[UploadFile] = File(...),
                        business_id: UUID = Form(...),
                        source_label: str | None = Form(None, max_length=100),
                        p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    """Synchronous: validates, stores, extracts and analyses before responding (200)."""
    p.require_write()
    s = get_settings()
    biz = get_business(db, p, business_id)
    if not files:
        raise ApiError(400, "EMPTY_UPLOAD", "At least one file is required.")
    if len(files) > s.max_files:
        raise ApiError(413, "FILE_TOO_LARGE", f"At most {s.max_files} files per upload.")
    payload = []
    for f in files:
        data = await _read_bounded(f, s.max_file_bytes)
        payload.append((f.filename or "unnamed", data))
    from starlette.concurrency import run_in_threadpool

    run, report, accepted, rejected = await run_in_threadpool(
        run_upload, db, p, biz, payload, source_label)
    if not accepted and rejected and all(r.code == "DUPLICATE_FILE" for r in rejected):
        raise ApiError(409, "DUPLICATE_UPLOAD", "All files were already uploaded.",
                       [{"field": "files", "issue": r.filename} for r in rejected][:20])
    return DataResponse(data=_result(run, report, [d for d, _ in accepted],
                                     [vars(r) for r in rejected]), meta=meta(request))


@router.get("/uploads/{upload_id}", response_model=DataResponse[UploadResult])
def get_upload(request: Request, upload_id: UUID, p: Principal = Depends(get_principal),
               db: Session = Depends(get_db)):
    run = db.get(m.AnalysisRun, upload_id)
    if run is None or run.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Upload not found.")
    report = db.scalar(select(m.Report).where(m.Report.analysis_run_id == run.id))
    docs = db.scalars(select(m.Document).where(m.Document.analysis_run_id == run.id)
                      .order_by(m.Document.created_at)).all()
    rejected = (report.summary.get("rejected_files", []) if report else [])
    return DataResponse(data=_result(run, report, docs, rejected), meta=meta(request))
