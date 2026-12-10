from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.deps import Page, page_params
from app.core.exceptions import not_implemented
from app.schemas.common import DataResponse, ListResponse, ReportStatus
from app.schemas.resources import ReportDetail, ReportSummary

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("", response_model=ListResponse[ReportSummary])
def list_reports(page: Page = Depends(page_params), business_id: UUID | None = None,
                 status: ReportStatus | None = None, date_from: date | None = None,
                 date_to: date | None = None):
    raise not_implemented("Report listing")


@router.get("/{report_id}", response_model=DataResponse[ReportDetail])
def get_report(report_id: UUID):
    raise not_implemented("Report detail")
