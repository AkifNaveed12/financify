
"""Resource schemas for the public contract (api-specification.md §9–15, planning.md B1.2)."""
from datetime import date
from enum import StrEnum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import (
    DocumentType,
    FindingCategory,
    FindingSourceType,
    FindingStatus,
    JobStatus,
    Money,
    ReportStatus,
    Severity,
    Strict,
    UtcDateTime,
)

Currency = str  # ISO 4217, validated on input models


# --- Businesses ---------------------------------------------------------------
class Business(BaseModel):
    business_id: UUID
    name: str
    sector: str | None = None
    currency: Currency | None = None
    created_at: UtcDateTime
    updated_at: UtcDateTime


class BusinessCreate(Strict):
    name: str = Field(min_length=1, max_length=200)
    sector: str | None = Field(default=None, max_length=50)
    currency: Currency = Field(default="PKR", pattern=r"^[A-Z]{3}$")
    external_reference: str | None = Field(default=None, max_length=100)


class BusinessUpdate(Strict):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    sector: str | None = Field(default=None, max_length=50)
    currency: Currency | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    external_reference: str | None = Field(default=None, max_length=100)


# --- Uploads & jobs ---------------------------------------------------------------
class AcceptedFile(BaseModel):
    file_id: UUID
    filename: str
    size_bytes: int
    sha256: str


class RejectedFile(BaseModel):
    filename: str
    code: str
    message: str


class UploadResult(BaseModel):
    """Files are stored and analysis is queued; poll GET /jobs/{job_id} for the report."""
    upload_id: UUID
    job_id: UUID | None = None
    report_id: UUID | None = None
    status: JobStatus
    accepted_files: list[AcceptedFile]
    rejected_files: list[RejectedFile]
    created_at: UtcDateTime


class JobProgress(BaseModel):
    completed_units: int
    total_units: int


class JobError(BaseModel):
    code: str
    message: str


class Job(BaseModel):
    job_id: UUID
    status: JobStatus
    stage: JobStatus
    progress: JobProgress | None = None
    message: str | None = None
    report_id: UUID | None = None
    error: JobError | None = None
    created_at: UtcDateTime
    updated_at: UtcDateTime


# --- Documents ---------------------------------------------------------------
class Document(BaseModel):
    document_id: UUID
    business_id: UUID
    upload_id: UUID | None = None
    document_type: DocumentType
    original_filename: str
    mime_type: str
    size_bytes: int
    page_count: int | None = None
    extraction_status: str
    extraction_warnings: list[str] = []
    invoice_id: UUID | None = None
    created_at: UtcDateTime


class DocumentRecord(BaseModel):
    """An invoice or credit note extracted from this document."""
    kind: Literal["invoice", "credit_note"]
    record_id: UUID
    number: str | None = None
    business_unit: str | None = None
    source_sheet: str | None = None
    source_row: int | None = None
    total_amount: Money | None = None
    currency: Currency | None = None
    has_open_findings: bool = False


class DocumentSheet(BaseModel):
    sheet: str
    role: str  # invoices | invoice_lines | input_tax | notes | ignored
    rows: int


class DocumentDetail(Document):
    classification_reason: str | None = None
    credit_note_ids: list[UUID] = []
    source_available: bool
    processing_versions: dict[str, str] = {}
    records: list[DocumentRecord] = []
    sheets: list[DocumentSheet] = []


# --- Invoices & credit notes ----------------------------------------------------------
class InvoiceLineItem(BaseModel):
    line_item_id: UUID
    description: str | None = None
    quantity: Money | None = None
    unit_price: Money | None = None
    discount_amount: Money | None = None
    taxable_amount: Money | None = None
    tax_rate: Money | None = None  # null unless explicit in source; never inferred
    tax_amount: Money | None = None
    line_total: Money | None = None
    source_page: int | None = None


class InvoiceSummary(BaseModel):
    invoice_id: UUID
    document_id: UUID
    invoice_number: str | None = None
    invoice_date: date | None = None
    supplier_name: str | None = None
    customer_name: str | None = None
    currency: Currency
    subtotal: Money | None = None
    tax_amount: Money | None = None
    total_amount: Money | None = None
    amount_paid: Money | None = None
    credit_applied: Money | None = None
    outstanding_amount: Money | None = None
    reconciliation_status: str | None = None
    extraction_status: str
    business_unit: str | None = None  # business code inside a multi-business workbook
    source_sheet: str | None = None
    source_row: int | None = None


class CreditNote(BaseModel):
    credit_note_id: UUID
    document_id: UUID
    credit_note_number: str | None = None
    issue_date: date | None = None
    related_invoice_id: UUID | None = None
    currency: Currency
    subtotal: Money | None = None
    tax_amount: Money | None = None
    total_amount: Money | None = None
    linkage_status: str


class InvoiceDetail(InvoiceSummary):
    line_items: list[InvoiceLineItem] = []
    credit_notes: list[CreditNote] = []
    credit_total_applied: Money | None = None
    credit_reference_status: str | None = None
    payment_references: list[str] = []
    extraction_warnings: list[str] = []


# --- Findings ---------------------------------------------------------------
class Finding(BaseModel):
    finding_id: UUID
    report_id: UUID
    business_id: UUID
    document_id: UUID | None = None
    category: FindingCategory
    source_type: FindingSourceType
    rule_id: str | None = None
    rule_version: str | None = None
    model_run_id: UUID | None = None
    severity: Severity
    title: str
    summary: str | None = None
    expected_value: Money | None = None
    observed_value: Money | None = None
    difference: Money | None = None
    currency: Currency | None = None
    status: FindingStatus
    created_at: UtcDateTime


class EvidenceRef(BaseModel):
    document_id: UUID | None = None
    field_name: str | None = None
    source_page: int | None = None
    source_sheet: str | None = None
    source_row: int | None = None
    source_text: str | None = None


class Explanation(BaseModel):
    status: str
    language: str | None = None
    explanation: str | None = None
    evidence_summary: str | None = None
    recommended_checks: list[str] = []
    regulatory_sources: list[dict] = []
    provider: str | None = None
    model: str | None = None
    prompt_version: str | None = None
    generated_at: str | None = None


class FindingDetail(Finding):
    evidence: list[EvidenceRef] = []
    calculation: dict | None = None
    inputs: dict | None = None
    rule_description: str | None = None
    anomaly_score: float | None = None
    score_type: str | None = None
    model_details: dict | None = None
    explanation_status: str = "not_requested"
    explanation: Explanation | None = None
    explanation_ur: Explanation | None = None  # Urdu explanation, when requested
    regulatory_support_status: str = "not_established"
    review_history: list[dict] = []


class ReviewAction(StrEnum):
    mark_reviewed = "mark_reviewed"
    accept = "accept"
    dismiss = "dismiss"
    resolve = "resolve"


class ReviewRequest(Strict):
    action: ReviewAction
    reason: str | None = Field(default=None, max_length=1000)
    note: str | None = Field(default=None, max_length=2000)


class ReviewResult(BaseModel):
    finding_id: UUID
    review_event_id: UUID
    prior_status: FindingStatus
    status: FindingStatus


class ExplanationRequest(Strict):
    finding_ids: list[UUID] = Field(min_length=1, max_length=10)
    language: str = Field(default="en", pattern="^(en|ur)$")


class ExplanationResultItem(Explanation):
    finding_id: UUID


class DownloadLink(BaseModel):
    url: str
    expires_in: int


# --- Reports ---------------------------------------------------------------
class BusinessRef(BaseModel):
    business_id: UUID
    name: str


class Period(BaseModel):
    start_date: date | None = None
    end_date: date | None = None


class ReportCounts(BaseModel):
    documents_processed: int
    invoices_found: int
    credit_notes_found: int
    rule_findings: int
    statistical_anomalies: int
    documents_needing_review: int


class ReportSummary(BaseModel):
    report_id: UUID
    business: BusinessRef
    status: ReportStatus
    created_at: UtcDateTime


class NarrativeInput(BaseModel):
    filename: str
    document_type: str
    status: str
    detail: str


class NotRunReason(BaseModel):
    reason: str
    count: int


class NarrativeCheck(BaseModel):
    rule_id: str
    name: str
    description: str
    family: str
    passed: int
    failed: int
    needs_review: int
    not_evaluated: int
    outcome: Literal["passed", "partial", "issues", "not_run"]
    not_run_reasons: list[NotRunReason] = []


class NarrativeIssue(BaseModel):
    finding_id: UUID
    severity: str
    source_type: str
    category: str
    status: str
    title: str
    what: str | None = None
    where: str | None = None
    expected: str | None = None
    observed: str | None = None
    difference: str | None = None


class ReportNarrative(BaseModel):
    """Plain-language report assembled from stored results only (no LLM)."""
    version: str
    headline: str
    overview: list[str]
    inputs: list[NarrativeInput]
    checks: list[NarrativeCheck]
    issues: list[NarrativeIssue]
    not_checked: list[str]
    next_steps: list[str]
    limitations: list[str] = []


class AiSummary(BaseModel):
    """LLM executive summary of the narrative; validated so it adds no numbers or verdicts."""
    status: Literal["generated", "unavailable"]
    summary: str | None = None
    key_points: list[str] = []
    provider: str | None = None
    model: str | None = None
    prompt_version: str | None = None
    generated_at: UtcDateTime | None = None


class ReportDetail(ReportSummary):
    period: Period
    summary: ReportCounts
    data_quality_warnings: list[str] = []
    limitations: list[str] = []
    rule_set_version: str | None = None
    model_run_ids: list[UUID] = []
    rejected_files: list[RejectedFile] = []
    rule_evaluations: dict[str, dict[str, int]] = {}
    pipeline_version: str | None = None
    document_ids: list[UUID] = []
    narrative: ReportNarrative | None = None
    ai_summary: AiSummary | None = None
    ai_summary_ur: AiSummary | None = None
