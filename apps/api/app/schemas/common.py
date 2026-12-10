"""API conventions (api-specification.md §4–5): envelopes, enums, money, timestamps."""
from datetime import UTC, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Generic, TypeVar

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, PlainSerializer

T = TypeVar("T")

# Money is always a decimal string in JSON; missing amounts are null, never "0.00".
Money = Annotated[Decimal, PlainSerializer(lambda d: str(d), return_type=str, when_used="json")]


def _utc_z(dt: datetime) -> str:
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z")


# ISO 8601 UTC with trailing Z.
UtcDateTime = Annotated[AwareDatetime, PlainSerializer(_utc_z, return_type=str, when_used="json")]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DocumentType(StrEnum):
    invoice = "invoice"
    credit_note = "credit_note"
    spreadsheet = "spreadsheet"  # workbook/CSV holding many records (additive, see README)
    unknown = "unknown"


class JobStatus(StrEnum):
    queued = "queued"
    validating = "validating"
    extracting = "extracting"
    normalizing = "normalizing"
    reconciling = "reconciling"
    scoring = "scoring"
    retrieving_evidence = "retrieving_evidence"
    generating_explanations = "generating_explanations"
    persisting = "persisting"
    completed = "completed"
    completed_with_warnings = "completed_with_warnings"
    failed = "failed"
    cancelled = "cancelled"
    needs_review = "needs_review"


class FindingCategory(StrEnum):
    data_quality = "data_quality"
    arithmetic_mismatch = "arithmetic_mismatch"
    payment_reconciliation = "payment_reconciliation"
    credit_note_reconciliation = "credit_note_reconciliation"
    duplicate_candidate = "duplicate_candidate"
    date_or_reference_issue = "date_or_reference_issue"
    statistical_anomaly = "statistical_anomaly"
    regulatory_finding = "regulatory_finding"
    tax_pattern = "tax_pattern"


class FindingSourceType(StrEnum):
    deterministic_rule = "deterministic_rule"
    unsupervised_model = "unsupervised_model"
    supervised_model = "supervised_model"
    verified_regulatory_rule = "verified_regulatory_rule"
    human_review = "human_review"


class Severity(StrEnum):
    low = "low"
    medium = "medium"
    high = "high"


class FindingStatus(StrEnum):
    needs_review = "needs_review"
    reviewed = "reviewed"
    accepted = "accepted"
    dismissed = "dismissed"
    resolved = "resolved"


class ReportStatus(StrEnum):
    completed = "completed"
    completed_with_warnings = "completed_with_warnings"
    failed = "failed"
    needs_review = "needs_review"


class Meta(BaseModel):
    request_id: str | None = None


class Pagination(BaseModel):
    limit: int
    next_cursor: str | None = None
    has_more: bool = False


class DataResponse(BaseModel, Generic[T]):
    data: T
    meta: Meta


class ListResponse(BaseModel, Generic[T]):
    data: list[T]
    pagination: Pagination
    meta: Meta


class ErrorDetail(BaseModel):
    field: str | None = None
    issue: str


class ErrorBody(BaseModel):
    code: str = Field(examples=["VALIDATION_ERROR"])
    message: str
    request_id: str | None = None
    details: list[ErrorDetail] = []


class ErrorResponse(BaseModel):
    error: ErrorBody


# Attach to routers so every documented error uses the standard envelope in OpenAPI.
ERROR_RESPONSES = {
    s: {"model": ErrorResponse}
    for s in (400, 401, 403, 404, 409, 413, 415, 422, 429, 500, 501, 503)
}
