from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.deps import Page, page_params
from app.core.exceptions import not_implemented
from app.schemas.common import DataResponse, ListResponse
from app.schemas.resources import InvoiceDetail, InvoiceSummary

router = APIRouter(prefix="/invoices", tags=["invoices"])


@router.get("", response_model=ListResponse[InvoiceSummary])
def list_invoices(page: Page = Depends(page_params), business_id: UUID | None = None,
                  date_from: date | None = None, date_to: date | None = None,
                  search: str | None = Query(None, max_length=100),
                  reconciliation_status: str | None = Query(None, max_length=30)):
    raise not_implemented("Invoice listing")


@router.get("/{invoice_id}", response_model=DataResponse[InvoiceDetail])
def get_invoice(invoice_id: UUID):
    raise not_implemented("Invoice detail")
