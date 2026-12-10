from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.deps import Page, page_params
from app.core.exceptions import not_implemented
from app.schemas.common import DataResponse, DocumentType, ListResponse
from app.schemas.resources import Document, DocumentDetail

router = APIRouter(prefix="/documents", tags=["documents"])


@router.get("", response_model=ListResponse[Document])
def list_documents(page: Page = Depends(page_params), business_id: UUID | None = None,
                   upload_id: UUID | None = None, document_type: DocumentType | None = None,
                   status: str | None = Query(None, max_length=30)):
    raise not_implemented("Document listing")


@router.get("/{document_id}", response_model=DataResponse[DocumentDetail])
def get_document(document_id: UUID):
    raise not_implemented("Document detail")
