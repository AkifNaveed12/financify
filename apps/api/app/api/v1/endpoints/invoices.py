from datetime import date
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import Page, meta, page_params, paginate
from app.core.exceptions import ApiError
from app.core.security import Principal, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse, ListResponse
from app.schemas.resources import CreditNote, InvoiceDetail, InvoiceLineItem, InvoiceSummary

router = APIRouter(prefix="/invoices", tags=["invoices"])
credit_router = APIRouter(prefix="/credit-notes", tags=["invoices"])


def _credits_printed(inv: m.Invoice) -> Decimal | None:
    items = (inv.raw_extraction or {}).get("credits_applied") or []
    if not items or any(i.get("amount") is None for i in items):
        return None
    return sum((Decimal(i["amount"]) for i in items), Decimal(0))


def _summary(inv: m.Invoice, paid: Decimal | None, credits: Decimal | None,
             recon: str | None) -> dict:
    return dict(invoice_id=inv.id, document_id=inv.document_id,
                invoice_number=inv.invoice_number, invoice_date=inv.issue_date,
                supplier_name=inv.supplier_name, customer_name=inv.customer_name,
                currency=inv.currency_code, subtotal=inv.subtotal, tax_amount=inv.tax_total,
                total_amount=inv.total, amount_paid=paid, credit_applied=credits,
                outstanding_amount=inv.outstanding_reported, reconciliation_status=recon,
                business_unit=(inv.raw_extraction or {}).get("entity"),
                source_sheet=inv.source_sheet, source_row=inv.source_row,
                extraction_status="completed_with_warnings"
                if (inv.raw_extraction or {}).get("warnings") else "completed")


def _recon_status(db: Session, ids: list) -> dict:
    """'has_findings' when any finding on the invoice still needs a decision, else
    'no_findings' (the checks ran and raised nothing open for this invoice)."""
    flagged = set(db.scalars(select(m.Finding.invoice_id).where(
        m.Finding.invoice_id.in_(ids), m.Finding.status == "needs_review")))
    return {i: "has_findings" if i in flagged else "no_findings" for i in ids}


def _owned(db: Session, p: Principal, invoice_id: UUID) -> m.Invoice:
    inv = db.get(m.Invoice, invoice_id)
    if inv is None or inv.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Invoice not found.")
    return inv


@router.get("", response_model=ListResponse[InvoiceSummary])
def list_invoices(request: Request, page: Page = Depends(page_params),
                  business_id: UUID | None = None, upload_id: UUID | None = None,
                  date_from: date | None = None, date_to: date | None = None,
                  search: str | None = Query(None, max_length=100),
                  reconciliation_status: str | None = Query(
                      None, pattern="^(has_findings|no_findings)$"),
                  p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    q = select(m.Invoice).where(m.Invoice.firm_id == p.firm_id)
    if business_id:
        q = q.where(m.Invoice.business_id == business_id)
    if upload_id:
        q = q.where(m.Invoice.analysis_run_id == upload_id)
    if date_from:
        q = q.where(m.Invoice.issue_date >= date_from)
    if date_to:
        q = q.where(m.Invoice.issue_date <= date_to)
    if search:
        like = f"%{search}%"
        q = q.where(or_(m.Invoice.invoice_number.ilike(like),
                        m.Invoice.customer_name.ilike(like),
                        m.Invoice.supplier_name.ilike(like)))
    if reconciliation_status:
        open_ids = select(m.Finding.invoice_id).where(m.Finding.invoice_id.is_not(None),
                                                      m.Finding.status == "needs_review")
        q = q.where(m.Invoice.id.in_(open_ids) if reconciliation_status == "has_findings"
                    else m.Invoice.id.not_in(open_ids))
    rows = db.scalars(q.order_by(m.Invoice.issue_date.desc().nulls_last(), m.Invoice.id)
                      .offset(page.offset).limit(page.limit + 1)).all()
    rows, pg = paginate(rows, page)
    recon = _recon_status(db, [i.id for i in rows]) if rows else {}
    return ListResponse(data=[InvoiceSummary(**_summary(
        i, i.amount_paid_reported, _credits_printed(i), recon.get(i.id))) for i in rows],
        pagination=pg, meta=meta(request))


def _cn(c: m.CreditNote) -> CreditNote:
    return CreditNote(credit_note_id=c.id, document_id=c.document_id,
                      credit_note_number=c.credit_note_number, issue_date=c.issue_date,
                      related_invoice_id=c.related_invoice_id, currency=c.currency_code,
                      subtotal=c.subtotal, tax_amount=c.tax_total, total_amount=c.total,
                      linkage_status=c.linkage_status)


@router.get("/{invoice_id}", response_model=DataResponse[InvoiceDetail])
def get_invoice(request: Request, invoice_id: UUID, p: Principal = Depends(get_principal),
                db: Session = Depends(get_db)):
    inv = _owned(db, p, invoice_id)
    items = db.scalars(select(m.InvoiceItem).where(m.InvoiceItem.invoice_id == inv.id)
                       .order_by(m.InvoiceItem.line_number)).all()
    cns = db.scalars(select(m.CreditNote).where(m.CreditNote.related_invoice_id == inv.id)).all()
    pays = db.execute(select(m.Payment.payment_date, m.Payment.payment_method,
                             m.PaymentAllocation.allocated_amount)
                      .join(m.PaymentAllocation, m.PaymentAllocation.payment_id == m.Payment.id)
                      .where(m.PaymentAllocation.invoice_id == inv.id)).all()
    linked = sum((c.total for c in cns if c.total is not None), Decimal(0)) if cns else None
    recon = _recon_status(db, [inv.id]).get(inv.id)
    return DataResponse(data=InvoiceDetail(
        **_summary(inv, inv.amount_paid_reported, _credits_printed(inv), recon),
        line_items=[InvoiceLineItem(line_item_id=i.id, description=i.description,
                                    quantity=i.quantity, unit_price=i.unit_price,
                                    discount_amount=i.discount_amount,
                                    taxable_amount=i.taxable_amount, tax_rate=i.tax_rate,
                                    tax_amount=i.tax_amount, line_total=i.line_total,
                                    source_page=i.source_page) for i in items],
        credit_notes=[_cn(c) for c in cns], credit_total_applied=linked,
        credit_reference_status="linked" if cns else (
            "printed_on_invoice_not_uploaded"
            if (inv.raw_extraction or {}).get("credits_applied") else "none"),
        payment_references=[f"{d or 'undated'} · {mth or 'payment'} · {amt}"
                            for d, mth, amt in pays],
        extraction_warnings=(inv.raw_extraction or {}).get("warnings", [])),
        meta=meta(request))


@credit_router.get("", response_model=ListResponse[CreditNote])
def list_credit_notes(request: Request, page: Page = Depends(page_params),
                      business_id: UUID | None = None, upload_id: UUID | None = None,
                      linkage_status: str | None = Query(None, max_length=20),
                      p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    q = select(m.CreditNote).where(m.CreditNote.firm_id == p.firm_id)
    if business_id:
        q = q.where(m.CreditNote.business_id == business_id)
    if upload_id:
        q = q.where(m.CreditNote.analysis_run_id == upload_id)
    if linkage_status:
        q = q.where(m.CreditNote.linkage_status == linkage_status)
    rows = db.scalars(q.order_by(m.CreditNote.issue_date.desc().nulls_last(), m.CreditNote.id)
                      .offset(page.offset).limit(page.limit + 1)).all()
    rows, pg = paginate(rows, page)
    return ListResponse(data=[_cn(c) for c in rows], pagination=pg, meta=meta(request))
