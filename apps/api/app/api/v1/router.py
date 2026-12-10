from fastapi import APIRouter

from app.api.v1.endpoints import businesses, documents, findings, invoices, reports, uploads
from app.schemas.common import ERROR_RESPONSES

api_router = APIRouter(prefix="/api/v1", responses=ERROR_RESPONSES)
for m in (businesses, uploads, documents, invoices, findings, reports):
    api_router.include_router(m.router)
