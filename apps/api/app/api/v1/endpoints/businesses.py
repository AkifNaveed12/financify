from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import Page, meta, page_params, paginate
from app.core.security import Principal, get_business, get_principal
from app.db import models as m
from app.db.session import get_db
from app.schemas.common import DataResponse, ListResponse
from app.schemas.resources import Business, BusinessCreate, BusinessUpdate

router = APIRouter(prefix="/businesses", tags=["businesses"])


def to_api(b: m.Business) -> Business:
    return Business(business_id=b.id, name=b.display_name or b.legal_name, sector=b.industry,
                    currency=b.currency_code, created_at=b.created_at, updated_at=b.updated_at)


@router.get("", response_model=ListResponse[Business])
def list_businesses(request: Request, page: Page = Depends(page_params),
                    search: str | None = Query(None, max_length=100),
                    sector: str | None = Query(None, max_length=50),
                    p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    q = select(m.Business).where(m.Business.firm_id == p.firm_id, m.Business.status == "active")
    if search:
        like = f"%{search}%"
        q = q.where(or_(m.Business.legal_name.ilike(like), m.Business.display_name.ilike(like),
                        m.Business.external_reference.ilike(like)))
    if sector:
        q = q.where(m.Business.industry == sector)
    rows = db.scalars(q.order_by(m.Business.created_at.desc(), m.Business.id)
                      .offset(page.offset).limit(page.limit + 1)).all()
    rows, pg = paginate(rows, page)
    return ListResponse(data=[to_api(b) for b in rows], pagination=pg, meta=meta(request))


@router.post("", response_model=DataResponse[Business], status_code=201)
def create_business(request: Request, body: BusinessCreate,
                    p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    p.require_write()
    b = m.Business(firm_id=p.firm_id, legal_name=body.name, industry=body.sector,
                   currency_code=body.currency, external_reference=body.external_reference)
    db.add(b)
    db.commit()
    db.refresh(b)
    return DataResponse(data=to_api(b), meta=meta(request))


@router.get("/{business_id}", response_model=DataResponse[Business])
def get_one(request: Request, business_id: UUID, p: Principal = Depends(get_principal),
            db: Session = Depends(get_db)):
    return DataResponse(data=to_api(get_business(db, p, business_id)), meta=meta(request))


@router.patch("/{business_id}", response_model=DataResponse[Business])
def update_business(request: Request, business_id: UUID, body: BusinessUpdate,
                    p: Principal = Depends(get_principal), db: Session = Depends(get_db)):
    p.require_write()
    b = get_business(db, p, business_id)
    patch = body.model_dump(exclude_unset=True)
    for api_f, db_f in (("name", "legal_name"), ("sector", "industry"),
                        ("currency", "currency_code"),
                        ("external_reference", "external_reference")):
        if api_f in patch and (patch[api_f] is not None or api_f in ("sector",
                                                                     "external_reference")):
            setattr(b, db_f, patch[api_f])
    b.updated_at = func.now()
    db.commit()
    db.refresh(b)
    return DataResponse(data=to_api(b), meta=meta(request))
