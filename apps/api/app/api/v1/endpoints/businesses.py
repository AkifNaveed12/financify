from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.deps import Page, page_params
from app.core.exceptions import not_implemented
from app.schemas.common import DataResponse, ListResponse
from app.schemas.resources import Business, BusinessCreate, BusinessUpdate

router = APIRouter(prefix="/businesses", tags=["businesses"])


@router.get("", response_model=ListResponse[Business])
def list_businesses(page: Page = Depends(page_params),
                    search: str | None = Query(None, max_length=100),
                    sector: str | None = Query(None, max_length=50)):
    raise not_implemented("Business listing")


@router.post("", response_model=DataResponse[Business], status_code=201)
def create_business(body: BusinessCreate):
    raise not_implemented("Business creation")


@router.get("/{business_id}", response_model=DataResponse[Business])
def get_business(business_id: UUID):
    raise not_implemented("Business detail")


@router.patch("/{business_id}", response_model=DataResponse[Business])
def update_business(business_id: UUID, body: BusinessUpdate):
    raise not_implemented("Business update")
