from fastapi import APIRouter

from app.api.v1.endpoints import (
    analysis,
    businesses,
    documents,
    findings,
    invoices,
    meta,
    portfolio,
    reports,
    uploads,
)
from app.schemas.common import ERROR_RESPONSES

api_router = APIRouter(prefix="/api/v1", responses=ERROR_RESPONSES)
for r in (meta.router, businesses.router, uploads.router, documents.router, invoices.router,
          invoices.credit_router, findings.router, reports.router, analysis.router,
          portfolio.router):
    api_router.include_router(r)
