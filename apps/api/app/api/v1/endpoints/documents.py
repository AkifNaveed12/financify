from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import Page, meta, page_params, paginate
from app.core.exceptions import ApiError
from app.core.security import Principal, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse, DocumentType, ListResponse
from app.schemas.resources import (
    Document,
    DocumentDetail,
    DocumentRecord,
    DocumentSheet,
    DownloadLink,
)
from app.services import storage

router = APIRouter(prefix="/documents", tags=["documents"])


def _doc(d: m.Document, invoice_id=None) -> dict:
    md = d.metadata_ or {}
    return dict(document_id=d.id, business_id=d.business_id, upload_id=d.analysis_run_id,
                document_type=d.document_type if d.document_type in DocumentType.__members__
                else "unknown",
                original_filename=d.original_filename, mime_type=d.mime_type,
                size_bytes=d.file_size_bytes, page_count=d.page_count,
                extraction_status=md.get("extraction_status", d.processing_status),
                extraction_warnings=md.get("extraction_warnings", []), invoice_id=invoice_id,
                created_at=d.created_at)


def _owned(db: Session, p: Principal, document_id: UUID) -> m.Document:
    d = db.get(m.Document, document_id)
    if d is None or d.firm_id != p.firm_id:
        raise ApiError(404, "NOT_FOUND", "Document not found.")
    return d


@router.get("", response_model=ListResponse[Document])
def list_documents(request: Request, page: Page = Depends(page_params),
                   business_id: UUID | None = None, upload_id: UUID | None = None,
                   document_type: DocumentType | None = None,
                   status: str | None = Query(None, max_length=30),
                   p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    q = select(m.Document).where(m.Document.firm_id == p.firm_id)
    if business_id:
        q = q.where(m.Document.business_id == business_id)
    if upload_id:
        q = q.where(m.Document.analysis_run_id == upload_id)
    if document_type:
        q = q.where(m.Document.document_type == document_type.value)
    if status:
        q = q.where(m.Document.processing_status == status)
    rows = db.scalars(q.order_by(m.Document.created_at.desc(), m.Document.id)
                      .offset(page.offset).limit(page.limit + 1)).all()
    rows, pg = paginate(rows, page)
    inv = dict(db.execute(select(m.Invoice.document_id, m.Invoice.id).where(
        m.Invoice.document_id.in_([d.id for d in rows]))).all()) if rows else {}
    return ListResponse(data=[Document(**_doc(d, inv.get(d.id))) for d in rows],
                        pagination=pg, meta=meta(request))


@router.get("/{document_id}", response_model=DataResponse[DocumentDetail])
def get_document(request: Request, document_id: UUID, p: Principal = Depends(get_principal),
                 db: Session = Depends(get_db)):
    d = _owned(db, p, document_id)
    invs = db.scalars(select(m.Invoice).where(m.Invoice.document_id == d.id)
                      .order_by(m.Invoice.source_row.nulls_last(), m.Invoice.invoice_number)).all()
    cns = db.scalars(select(m.CreditNote).where(m.CreditNote.document_id == d.id)
                     .order_by(m.CreditNote.credit_note_number)).all()
    inv_ids, cn_ids = [i.id for i in invs], [c.id for c in cns]
    open_ = set(db.scalars(select(m.Finding.invoice_id).where(
        m.Finding.document_id == d.id, m.Finding.status == "needs_review"))) | set(
        db.scalars(select(m.Finding.credit_note_id).where(
            m.Finding.document_id == d.id, m.Finding.status == "needs_review")))
    records = [DocumentRecord(kind="invoice", record_id=i.id, number=i.invoice_number,
                              business_unit=(i.raw_extraction or {}).get("entity"),
                              source_sheet=i.source_sheet, source_row=i.source_row,
                              total_amount=i.total, currency=i.currency_code,
                              has_open_findings=i.id in open_) for i in invs]
    records += [DocumentRecord(kind="credit_note", record_id=c.id, number=c.credit_note_number,
                               business_unit=(c.raw_extraction or {}).get("entity"),
                               source_sheet=(c.raw_extraction or {}).get("source_sheet"),
                               source_row=(c.raw_extraction or {}).get("source_row"),
                               total_amount=c.total, currency=c.currency_code,
                               has_open_findings=c.id in open_) for c in cns]
    md = d.metadata_ or {}
    sheets = [DocumentSheet(sheet=str(x.get("sheet")), role=x.get("role", "ignored"),
                            rows=x.get("rows", 0)) for x in md.get("sheets", [])]
    return DataResponse(data=DocumentDetail(
        **_doc(d, inv_ids[0] if len(inv_ids) == 1 else None),
        classification_reason=md.get("classification_reason"), credit_note_ids=cn_ids,
        source_available=True, records=records, sheets=sheets,
        processing_versions={"extraction": md.get("extraction_version", "")}),
        meta=meta(request))


@router.get("/{document_id}/download", response_model=DataResponse[DownloadLink])
def download(request: Request, document_id: UUID, p: Principal = Depends(get_principal),
             db: Session = Depends(get_db)):
    d = _owned(db, p, document_id)
    return DataResponse(data=DownloadLink(url=storage.signed_url(d.storage_path, 120),
                                          expires_in=120), meta=meta(request))
