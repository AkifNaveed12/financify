from dataclasses import dataclass

from fastapi import Query


@dataclass
class Page:
    limit: int
    cursor: str | None


def page_params(
    limit: int = Query(25, ge=1, le=100),
    cursor: str | None = Query(None, max_length=200),
) -> Page:
    return Page(limit, cursor)
