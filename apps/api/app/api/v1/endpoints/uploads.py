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
from app.schemas.common import DataResponse, JobStatus
from app.schemas.resources import (
    AcceptedFile,
    Job,
    JobError,
    JobProgress,
    RejectedFile,
    UploadResult,
)
from app.services import worker
from app.services.pipeline import accept_upload

router = APIRouter(tags=["uploads"])


async def _read_bounded(f: UploadFile, limit: int) -> bytes:
    data = await f.read(limit + 1)  # never read more than the limit + 1 byte
    return data


def _result(run: m.AnalysisRun, report: m.Report | None, docs: list[m.Document],
            rejected: list[dict]) -> UploadResult:
    return UploadResult(
        upload_id=run.id, job_id=run.id, report_id=report.id if report else None,
        status=_job_status(run),
        accepted_files=[AcceptedFile(file_id=d.id, filename=d.original_filename,
                                     size_bytes=d.file_size_bytes, sha256=d.sha256)
                        for d in docs],
        rejected_files=[RejectedFile(**r) for r in rejected], created_at=run.created_at)


def _job_status(run: m.AnalysisRun) -> str:
    """analysis_runs.status 'running' is reported as the current stage (a JobStatus value)."""
    if run.status == "running":
        return run.stage if run.stage in JobStatus.__members__ else "extracting"
    return run.status


@router.post("/uploads", response_model=DataResponse[UploadResult], status_code=202)
async def create_upload(request: Request, files: list[UploadFile] = File(...),
                        business_id: UUID = Form(...),
                        source_label: str | None = Form(None, max_length=100),
                        p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    """Validates and stores the files, queues the analysis and returns 202 with a job_id.
    Poll GET /jobs/{job_id}; the report_id appears when processing finishes."""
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

    run, docs, rejected = await run_in_threadpool(accept_upload, db, p, biz, payload,
                                                  source_label)
    if not docs and rejected and all(r.code == "DUPLICATE_FILE" for r in rejected):
        raise ApiError(409, "DUPLICATE_UPLOAD", "All files were already uploaded.",
                       [{"field": "files", "issue": r.filename} for r in rejected][:20])
    worker.notify()
    return DataResponse(data=_result(run, None, docs, [vars(r) for r in rejected]),
                        meta=meta(request))


@router.get("/uploads/{upload_id}", response_model=DataResponse[UploadResult])
def get_upload(request: Request, upload_id: UUID, p: Principal = Depends(get_principal),
               db: Session = Depends(get_db)):
    run = db.get(m.AnalysisRun, upload_id)
    if run is None or run.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Upload not found.")
    report = db.scalar(select(m.Report).where(m.Report.analysis_run_id == run.id))
    docs = db.scalars(select(m.Document).where(m.Document.analysis_run_id == run.id)
                      .order_by(m.Document.created_at)).all()
    rejected = run.rejected_files or (report.summary.get("rejected_files", []) if report else [])
    return DataResponse(data=_result(run, report, docs, rejected), meta=meta(request))


STAGE_MESSAGE = {
    "queued": "Waiting to start.",
    "extracting": "Reading {done} of {total} files.",
    "reconciling": "Checking calculations, payments, credit notes and tax periods.",
}


@router.get("/jobs/{job_id}", response_model=DataResponse[Job], tags=["jobs"])
def get_job(request: Request, job_id: UUID, p: Principal = Depends(get_principal),
            db: Session = Depends(get_db)):
    run = db.get(m.AnalysisRun, job_id)
    if run is None or run.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Job not found.")
    report_id = db.scalar(select(m.Report.id).where(m.Report.analysis_run_id == run.id))
    status = _job_status(run)
    msg = STAGE_MESSAGE.get(status, "")
    return DataResponse(data=Job(
        job_id=run.id, status=status, stage=status,
        progress=(JobProgress(completed_units=run.progress_done, total_units=run.progress_total)
                  if run.progress_total else None),
        message=msg.format(done=run.progress_done, total=run.progress_total) or None,
        report_id=report_id,
        error=(JobError(code="PROCESSING_FAILED", message=run.error_summary)
               if run.status == "failed" and run.error_summary else None),
        created_at=run.created_at,
        updated_at=run.completed_at or run.heartbeat_at or run.created_at), meta=meta(request))
