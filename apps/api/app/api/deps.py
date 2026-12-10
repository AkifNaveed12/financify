import base64
from dataclasses import dataclass

from fastapi import Query, Request

from app.core.exceptions import ApiError
from app.schemas.common import Meta, Pagination


@dataclass
class Page:
    limit: int
    offset: int


def page_params(
    limit: int = Query(25, ge=1, le=100),
    cursor: str | None = Query(None, max_length=200),
) -> Page:
    # shortcut: opaque offset cursor; switch to keyset (created_at, id) if lists grow large.
    offset = 0
    if cursor:
        try:
            offset = int(base64.urlsafe_b64decode(cursor.encode()).decode().removeprefix("o:"))
        except Exception:
            raise ApiError(422, "VALIDATION_ERROR", "Invalid cursor.",
                           [{"field": "cursor", "issue": "Malformed cursor."}])
    return Page(limit, max(0, offset))


def paginate(rows: list, page: Page) -> tuple[list, Pagination]:
    """rows must be fetched with limit+1."""
    more = len(rows) > page.limit
    nxt = base64.urlsafe_b64encode(f"o:{page.offset + page.limit}".encode()).decode() \
        if more else None
    return rows[: page.limit], Pagination(limit=page.limit, next_cursor=nxt, has_more=more)


def meta(request: Request) -> Meta:
    return Meta(request_id=getattr(request.state, "request_id", None))
