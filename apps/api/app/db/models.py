"""ORM mapping of migration 0001. The migration is the source of truth for constraints."""
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import ForeignKey, MetaData, Numeric, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(schema="app")


def pk():
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


def fk(target: str, nullable=False):
    return mapped_column(UUID(as_uuid=True), ForeignKey(target), nullable=nullable)


def ts():
    return mapped_column(server_default=func.now(), default=None)


M = Numeric(18, 2)


class Firm(Base):
    __tablename__ = "firms"
    id: Mapped[uuid.UUID] = pk()
    name: Mapped[str]
    slug: Mapped[str]
    status: Mapped[str] = mapped_column(default="active")
    created_at: Mapped[datetime] = ts()


class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = pk()
    auth_user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    email: Mapped[str]
    display_name: Mapped[str | None]


class FirmMembership(Base):
    __tablename__ = "firm_memberships"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    user_id: Mapped[uuid.UUID] = fk("app.users.id")
    role: Mapped[str]
    status: Mapped[str] = mapped_column(default="active")


class Business(Base):
    __tablename__ = "businesses"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    legal_name: Mapped[str]
    display_name: Mapped[str | None]
    tax_identifier: Mapped[str | None]
    industry: Mapped[str | None]
    external_reference: Mapped[str | None]
    currency_code: Mapped[str] = mapped_column(default="PKR")
    status: Mapped[str] = mapped_column(default="active")
    created_at: Mapped[datetime] = ts()
    updated_at: Mapped[datetime] = ts()


class AnalysisRun(Base):
    __tablename__ = "analysis_runs"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    initiated_by: Mapped[uuid.UUID | None] = fk("app.users.id", True)
    status: Mapped[str] = mapped_column(default="queued")
    pipeline_version: Mapped[str]
    extraction_version: Mapped[str | None]
    normalization_version: Mapped[str | None]
    rule_set_version: Mapped[str | None]
    feature_schema_version: Mapped[str | None]
    source_label: Mapped[str | None]
    error_summary: Mapped[str | None]
    warnings: Mapped[list] = mapped_column(JSONB, default=list)
    started_at: Mapped[datetime | None]
    completed_at: Mapped[datetime | None]
    # background job state (migration 0003)
    stage: Mapped[str | None]
    progress_done: Mapped[int] = mapped_column(default=0)
    progress_total: Mapped[int] = mapped_column(default=0)
    heartbeat_at: Mapped[datetime | None]
    attempts: Mapped[int] = mapped_column(default=0)
    rejected_files: Mapped[list] = mapped_column(JSONB, default=list)
    created_at: Mapped[datetime] = ts()


class Document(Base):
    __tablename__ = "documents"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    analysis_run_id: Mapped[uuid.UUID | None] = fk("app.analysis_runs.id", True)
    uploaded_by: Mapped[uuid.UUID | None] = fk("app.users.id", True)
    storage_bucket: Mapped[str]
    storage_path: Mapped[str]
    original_filename: Mapped[str]
    mime_type: Mapped[str]
    file_extension: Mapped[str | None]
    file_size_bytes: Mapped[int]
    sha256: Mapped[str]
    document_type: Mapped[str] = mapped_column(default="unknown")
    processing_status: Mapped[str] = mapped_column(default="uploaded")
    page_count: Mapped[int | None]
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, default=dict)
    created_at: Mapped[datetime] = ts()


class AnalysisDocument(Base):
    __tablename__ = "analysis_documents"
    analysis_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("app.analysis_runs.id"), primary_key=True)
    document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("app.documents.id"), primary_key=True)


class Invoice(Base):
    __tablename__ = "invoices"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    document_id: Mapped[uuid.UUID] = fk("app.documents.id")
    analysis_run_id: Mapped[uuid.UUID | None] = fk("app.analysis_runs.id", True)
    invoice_number: Mapped[str | None]
    reference: Mapped[str | None]
    supplier_name: Mapped[str | None]
    supplier_identifier: Mapped[str | None]
    customer_name: Mapped[str | None]
    customer_identifier: Mapped[str | None]
    issue_date: Mapped[date | None]
    due_date: Mapped[date | None]
    currency_code: Mapped[str]
    subtotal: Mapped[Decimal | None] = mapped_column(M)
    discount_total: Mapped[Decimal | None] = mapped_column(M)
    tax_total: Mapped[Decimal | None] = mapped_column(M)
    other_charges_total: Mapped[Decimal | None] = mapped_column(M)
    total: Mapped[Decimal | None] = mapped_column(M)
    amount_paid_reported: Mapped[Decimal | None] = mapped_column(M)
    outstanding_reported: Mapped[Decimal | None] = mapped_column(M)
    source_row: Mapped[int | None]
    source_sheet: Mapped[str | None]
    status: Mapped[str] = mapped_column(default="needs_review")
    raw_extraction: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = ts()


class InvoiceItem(Base):
    __tablename__ = "invoice_items"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    invoice_id: Mapped[uuid.UUID] = fk("app.invoices.id")
    line_number: Mapped[int]
    description: Mapped[str | None]
    quantity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    unit_price: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    discount_amount: Mapped[Decimal | None] = mapped_column(M)
    taxable_amount: Mapped[Decimal | None] = mapped_column(M)
    tax_rate: Mapped[Decimal | None] = mapped_column(Numeric(9, 4))
    tax_amount: Mapped[Decimal | None] = mapped_column(M)
    line_total: Mapped[Decimal | None] = mapped_column(M)
    source_page: Mapped[int | None]
    source_row: Mapped[int | None]


class CreditNote(Base):
    __tablename__ = "credit_notes"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    document_id: Mapped[uuid.UUID] = fk("app.documents.id")
    analysis_run_id: Mapped[uuid.UUID | None] = fk("app.analysis_runs.id", True)
    related_invoice_id: Mapped[uuid.UUID | None] = fk("app.invoices.id", True)
    related_invoice_reference: Mapped[str | None]
    credit_note_number: Mapped[str | None]
    supplier_name: Mapped[str | None]
    customer_name: Mapped[str | None]
    issue_date: Mapped[date | None]
    currency_code: Mapped[str]
    subtotal: Mapped[Decimal | None] = mapped_column(M)
    tax_total: Mapped[Decimal | None] = mapped_column(M)
    total: Mapped[Decimal | None] = mapped_column(M)
    reason: Mapped[str | None]
    linkage_status: Mapped[str] = mapped_column(default="unresolved")
    raw_extraction: Mapped[dict] = mapped_column(JSONB, default=dict)


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    document_id: Mapped[uuid.UUID | None] = fk("app.documents.id", True)
    external_reference: Mapped[str | None]
    payment_date: Mapped[date | None]
    currency_code: Mapped[str]
    amount: Mapped[Decimal] = mapped_column(M)
    payment_method: Mapped[str | None]
    counterparty: Mapped[str | None]
    status: Mapped[str] = mapped_column(default="unmatched")


class PaymentAllocation(Base):
    __tablename__ = "payment_allocations"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    payment_id: Mapped[uuid.UUID] = fk("app.payments.id")
    invoice_id: Mapped[uuid.UUID] = fk("app.invoices.id")
    allocated_amount: Mapped[Decimal] = mapped_column(M)
    allocation_date: Mapped[date | None]
    allocation_method: Mapped[str] = mapped_column(default="manual")


class Rule(Base):
    __tablename__ = "rules"
    id: Mapped[uuid.UUID] = pk()
    rule_code: Mapped[str]
    category: Mapped[str]
    name: Mapped[str]
    description: Mapped[str | None]


class RuleVersion(Base):
    __tablename__ = "rule_versions"
    id: Mapped[uuid.UUID] = pk()
    rule_id: Mapped[uuid.UUID] = fk("app.rules.id")
    version: Mapped[str]
    configuration: Mapped[dict] = mapped_column(JSONB, default=dict)
    implementation_ref: Mapped[str]


class ModelRun(Base):
    __tablename__ = "model_runs"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    analysis_run_id: Mapped[uuid.UUID] = fk("app.analysis_runs.id")
    model_name: Mapped[str]
    model_version: Mapped[str]
    artifact_uri: Mapped[str | None]
    feature_schema_version: Mapped[str]
    training_dataset_version: Mapped[str | None]
    threshold: Mapped[Decimal | None] = mapped_column(Numeric)
    score_type: Mapped[str]
    score_direction: Mapped[str]
    parameters: Mapped[dict] = mapped_column(JSONB, default=dict)
    metrics: Mapped[dict] = mapped_column(JSONB, default=dict)
    run_metadata: Mapped[dict] = mapped_column(JSONB, default=dict)


class Finding(Base):
    __tablename__ = "findings"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    analysis_run_id: Mapped[uuid.UUID] = fk("app.analysis_runs.id")
    source_type: Mapped[str]
    category: Mapped[str]
    severity: Mapped[str]
    status: Mapped[str] = mapped_column(default="needs_review")
    title: Mapped[str]
    summary: Mapped[str | None]
    rule_version_id: Mapped[uuid.UUID | None] = fk("app.rule_versions.id", True)
    model_run_id: Mapped[uuid.UUID | None] = fk("app.model_runs.id", True)
    document_id: Mapped[uuid.UUID | None] = fk("app.documents.id", True)
    invoice_id: Mapped[uuid.UUID | None] = fk("app.invoices.id", True)
    credit_note_id: Mapped[uuid.UUID | None] = fk("app.credit_notes.id", True)
    currency_code: Mapped[str | None]
    expected_value: Mapped[Decimal | None] = mapped_column(M)
    observed_value: Mapped[Decimal | None] = mapped_column(M)
    difference: Mapped[Decimal | None] = mapped_column(M)
    fingerprint: Mapped[str | None]
    details: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = ts()


class FindingEvidence(Base):
    __tablename__ = "finding_evidence"
    id: Mapped[uuid.UUID] = pk()
    finding_id: Mapped[uuid.UUID] = fk("app.findings.id")
    document_id: Mapped[uuid.UUID | None] = fk("app.documents.id", True)
    evidence_type: Mapped[str]
    field_name: Mapped[str | None]
    source_page: Mapped[int | None]
    source_sheet: Mapped[str | None]
    source_row: Mapped[int | None]
    source_text: Mapped[str | None] = mapped_column(Text)
    evidence_payload: Mapped[dict] = mapped_column(JSONB, default=dict)


class Report(Base):
    __tablename__ = "reports"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    business_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True))
    analysis_run_id: Mapped[uuid.UUID] = fk("app.analysis_runs.id")
    status: Mapped[str] = mapped_column(default="generated")
    title: Mapped[str]
    summary: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = ts()


class ReviewAction(Base):
    __tablename__ = "review_actions"
    id: Mapped[uuid.UUID] = pk()
    firm_id: Mapped[uuid.UUID] = fk("app.firms.id")
    finding_id: Mapped[uuid.UUID] = fk("app.findings.id")
    reviewer_id: Mapped[uuid.UUID | None] = fk("app.users.id", True)
    action: Mapped[str]
    prior_status: Mapped[str]
    new_status: Mapped[str]
    reason: Mapped[str | None]
    note: Mapped[str | None]
    created_at: Mapped[datetime] = ts()
