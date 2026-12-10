/**
 * PROVISIONAL API CONTRACT TYPES.
 *
 * Source: api-specification.md §4, §5, §8–§18 (v1.0.0). No field here is invented.
 * Fields the spec marks as nullable or "where available" are typed optional/nullable.
 *
 * When Akif publishes packages/contracts/openapi.json, run `npm run api:types` and
 * replace each type below with a re-export from ./generated/schema. Features import
 * only from this file, so that swap touches nothing else.
 * See FRONTEND_DESIGN.md §3 for conflicts between documents and the defaults used here.
 */

// ---------- Primitives (§4) ----------

/** Decimal string, e.g. "116000.00". Never a JS number. Missing is null, not "0.00". */
export type DecimalString = string;
/** ISO 4217 code, e.g. "PKR". */
export type CurrencyCode = string;
/** YYYY-MM-DD */
export type DateOnly = string;
/** ISO 8601 UTC timestamp */
export type Timestamp = string;

export type DocumentType = "invoice" | "credit_note" | "unknown";

export type JobStatus =
  | "queued"
  | "validating"
  | "extracting"
  | "normalizing"
  | "reconciling"
  | "scoring"
  | "retrieving_evidence"
  | "generating_explanations"
  | "persisting"
  | "completed"
  | "completed_with_warnings"
  | "failed"
  | "cancelled"
  | "needs_review";

export type FindingCategory =
  | "data_quality"
  | "arithmetic_mismatch"
  | "payment_reconciliation"
  | "credit_note_reconciliation"
  | "duplicate_candidate"
  | "date_or_reference_issue"
  | "statistical_anomaly"
  | "regulatory_finding";

export type FindingSourceType =
  | "deterministic_rule"
  | "unsupervised_model"
  | "supervised_model"
  | "verified_regulatory_rule"
  | "human_review";

export type Severity = "low" | "medium" | "high";

export type FindingStatus = "needs_review" | "reviewed" | "accepted" | "dismissed" | "resolved";

export type ReviewAction = "mark_reviewed" | "accept" | "dismiss" | "resolve";

export type ReportStatus = "completed" | "completed_with_warnings" | "failed" | "needs_review";

// ---------- Envelopes (§5) ----------

export type ResponseMeta = { request_id: string };

export type ItemResponse<T> = { data: T; meta: ResponseMeta };

export type CursorPagination = {
  limit: number;
  next_cursor: string | null;
  has_more: boolean;
  /** Not in the v1 spec; rendered only if the backend adds it (FRONTEND_DESIGN.md C14). */
  total_count?: number;
};

export type ListResponse<T> = { data: T[]; pagination: CursorPagination; meta: ResponseMeta };

export type ApiErrorDetail = { field?: string; issue?: string };

export type ApiErrorEnvelope = {
  error: { code: string; message: string; request_id?: string; details?: ApiErrorDetail[] };
};

export type ListParams = { limit?: number; cursor?: string | null };

// ---------- Health & meta (§8) ----------

export type HealthResponse = { status: string; service: string; version: string };

export type ReadyResponse = { status: string; checks: Record<string, string> };

export type MetaResponse = {
  api_version?: string;
  supported_extensions?: string[];
  max_file_size_mb?: number;
  max_files_per_upload?: number;
  supported_currencies?: string[];
  capabilities?: {
    async_processing?: boolean;
    rag?: boolean;
    pdf_export?: boolean;
    urdu_explanations?: boolean;
  };
  mode?: string;
};

// ---------- Businesses (§9) ----------

export type Business = {
  business_id: string;
  name: string;
  sector: string | null;
  currency: CurrencyCode | null;
  external_reference?: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type BusinessListParams = ListParams & { search?: string; sector?: string };

export type BusinessCreate = {
  name: string;
  sector?: string | null;
  currency?: CurrencyCode | null;
  external_reference?: string | null;
};

// ---------- Uploads & jobs (§10, §11) ----------

export type AcceptedFile = { file_id: string; filename: string; size_bytes: number; sha256: string };

export type RejectedFile = { filename: string; code?: string; message?: string };

export type UploadResponse = {
  upload_id: string;
  job_id?: string | null;
  status: JobStatus;
  accepted_files: AcceptedFile[];
  rejected_files: RejectedFile[];
  report_id?: string | null;
  created_at: Timestamp;
};

export type Job = {
  job_id: string;
  status: JobStatus;
  stage?: JobStatus | null;
  /** Present only when work units are actually measured. */
  progress?: { completed_units: number; total_units: number } | null;
  message?: string | null;
  report_id: string | null;
  error: { code: string; message: string } | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

// ---------- Documents (§12) ----------

export type DocumentSummary = {
  document_id: string;
  business_id: string;
  upload_id: string | null;
  document_type: DocumentType;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  page_count: number | null;
  extraction_status: string;
  extraction_warnings: string[];
  invoice_id: string | null;
  created_at: Timestamp;
};

export type DocumentListParams = ListParams & {
  business_id?: string;
  upload_id?: string;
  document_type?: DocumentType;
  status?: string;
};

export type ExtractedFieldView = {
  field_name: string;
  raw_value: string | null;
  normalized_value: string | null;
  source_page?: number | null;
  source_sheet?: string | null;
  source_row?: number | null;
  confidence?: number | null;
  validation_status?: string | null;
};

export type DocumentDetail = DocumentSummary & {
  classification_reason?: string | null;
  related_invoice_ids?: string[];
  related_credit_note_ids?: string[];
  source_available?: boolean;
  extracted_fields?: ExtractedFieldView[];
  processing_versions?: Record<string, string | null>;
};

// ---------- Invoices (§13) ----------

export type InvoiceSummary = {
  invoice_id: string;
  document_id: string;
  invoice_number: string | null;
  invoice_date: DateOnly | null;
  due_date?: DateOnly | null;
  supplier_name: string | null;
  customer_name: string | null;
  currency: CurrencyCode;
  subtotal: DecimalString | null;
  tax_amount: DecimalString | null;
  total_amount: DecimalString | null;
  amount_paid: DecimalString | null;
  credit_applied: DecimalString | null;
  outstanding_amount: DecimalString | null;
  reconciliation_status: string | null;
  extraction_status: string | null;
};

export type InvoiceListParams = ListParams & {
  business_id?: string;
  document_type?: DocumentType;
  date_from?: DateOnly;
  date_to?: DateOnly;
  search?: string;
  reconciliation_status?: string;
};

export type InvoiceLineItem = {
  line_item_id: string;
  description: string | null;
  quantity: DecimalString | null;
  unit_price: DecimalString | null;
  discount_amount: DecimalString | null;
  taxable_amount: DecimalString | null;
  tax_rate: DecimalString | null;
  tax_amount: DecimalString | null;
  line_total: DecimalString | null;
  source_page: number | null;
};

export type InvoiceDetail = InvoiceSummary & {
  line_items: InvoiceLineItem[];
  payments?: Array<{ reference: string | null; date: DateOnly | null; amount: DecimalString | null }>;
  credit_notes?: Array<{ credit_note_id: string; credit_note_number: string | null; total: DecimalString | null }>;
  credit_total_applied?: DecimalString | null;
  credit_reference_status?: string | null;
  reconciliation_summary?: Record<string, unknown> | null;
  extraction_warnings?: string[];
};

// ---------- Findings (§14, §17, §18) ----------

export type FindingSummary = {
  finding_id: string;
  report_id: string | null;
  business_id: string;
  document_id: string | null;
  category: FindingCategory;
  source_type: FindingSourceType;
  rule_id: string | null;
  rule_version: string | null;
  model_run_id: string | null;
  severity: Severity | null;
  title: string;
  summary: string | null;
  expected_value: DecimalString | null;
  observed_value: DecimalString | null;
  difference: DecimalString | null;
  currency: CurrencyCode | null;
  status: FindingStatus;
  created_at: Timestamp;
};

export type FindingListParams = ListParams & {
  business_id?: string;
  report_id?: string;
  document_id?: string;
  category?: FindingCategory;
  source_type?: FindingSourceType;
  severity?: Severity;
  status?: FindingStatus;
  date_from?: DateOnly;
  date_to?: DateOnly;
  sort?: string;
};

export type RegulatorySource = {
  source_id: string;
  title: string;
  issuing_authority?: string | null;
  source_url?: string | null;
  publication_date?: DateOnly | null;
  effective_from?: DateOnly | null;
  effective_to?: DateOnly | null;
  section_reference?: string | null;
  page_number?: number | null;
  excerpt?: string | null;
};

export type FindingDetail = FindingSummary & {
  calculation_details?: Record<string, unknown> | null;
  evidence?: Array<{
    evidence_type?: string;
    document_id?: string | null;
    field_name?: string | null;
    source_page?: number | null;
    source_sheet?: string | null;
    source_row?: number | null;
    source_text?: string | null;
    payload?: Record<string, unknown> | null;
  }>;
  /** Statistical anomalies only; never a probability (§14.3). */
  anomaly_score?: DecimalString | number | null;
  anomaly_rank?: number | null;
  score_type?: string | null;
  model?: { name: string; version: string; threshold?: string | number | null } | null;
  feature_evidence?: Array<{ feature: string; value: string | number | null; reference?: string | null }>;
  regulatory_sources?: RegulatorySource[];
  regulatory_support_status?: "established" | "not_established" | string | null;
  explanation?: {
    status: string;
    language?: string;
    explanation?: string | null;
    evidence_summary?: string[] | string | null;
    recommended_checks?: string[] | null;
    generated_at?: Timestamp | null;
  } | null;
  review_history?: Array<{
    review_event_id: string;
    action: ReviewAction;
    reason?: string | null;
    note?: string | null;
    actor?: string | null;
    created_at: Timestamp;
  }>;
};

export type ReviewRequest = { action: ReviewAction; reason?: string | null; note?: string | null };

export type ReviewResponse = { finding_id: string; status: FindingStatus; review_event_id: string };

// ---------- Reports (§15) ----------

export type ReportSummaryCounts = {
  documents_processed?: number;
  invoices_found?: number;
  credit_notes_found?: number;
  rule_findings?: number;
  statistical_anomalies?: number;
  documents_needing_review?: number;
};

export type ReportSummary = {
  report_id: string;
  business: { business_id: string; name: string };
  period: { start_date: DateOnly | null; end_date: DateOnly | null };
  status: ReportStatus;
  summary?: ReportSummaryCounts;
  created_at: Timestamp;
};

export type ReportListParams = ListParams & {
  business_id?: string;
  status?: ReportStatus;
  date_from?: DateOnly;
  date_to?: DateOnly;
};

export type ReportDetail = ReportSummary & {
  data_quality_warnings: string[];
  limitations: string[];
  rule_set_version: string | null;
  model_run_ids: string[];
};
