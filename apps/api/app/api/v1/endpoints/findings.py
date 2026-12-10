from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.deps import Page, page_params
from app.core.exceptions import not_implemented
from app.schemas.common import (
    DataResponse,
    FindingCategory,
    FindingSourceType,
    FindingStatus,
    ListResponse,
    Severity,
)
from app.schemas.resources import Finding, FindingDetail

router = APIRouter(prefix="/findings", tags=["findings"])


@router.get("", response_model=ListResponse[Finding])
def list_findings(page: Page = Depends(page_params), business_id: UUID | None = None,
                  report_id: UUID | None = None, document_id: UUID | None = None,
                  category: FindingCategory | None = None,
                  source_type: FindingSourceType | None = None,
                  severity: Severity | None = None, status: FindingStatus | None = None,
                  date_from: date | None = None, date_to: date | None = None):
    raise not_implemented("Finding listing")


@router.get("/{finding_id}", response_model=DataResponse[FindingDetail])
def get_finding(finding_id: UUID):
    raise not_implemented("Finding detail")
