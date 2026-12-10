from uuid import UUID

from fastapi import APIRouter, File, Form, UploadFile

from app.core.exceptions import not_implemented
from app.schemas.common import DataResponse
from app.schemas.resources import Job, UploadResult

router = APIRouter(tags=["uploads"])


@router.post("/uploads", response_model=DataResponse[UploadResult])
def create_upload(files: list[UploadFile] = File(...), business_id: UUID = Form(...),
                  source_label: str | None = Form(None, max_length=100)):
    raise not_implemented("Document upload")


@router.get("/uploads/{upload_id}", response_model=DataResponse[UploadResult])
def get_upload(upload_id: UUID):
    raise not_implemented("Upload lookup")


@router.get("/jobs/{job_id}", response_model=DataResponse[Job])
def get_job(job_id: UUID):
    raise not_implemented("Job status")
