/**
 * API CONTRACT TYPES.
 *
 * Resource shapes come from the backend OpenAPI schema (packages/contracts/openapi.json),
 * generated into ./generated/schema.ts by `npm run api:types`. Re-run it whenever the
 * backend changes; `npm run typecheck` then shows every screen affected.
 *
 * Hand-written types remain only where the schema is untyped (GET /meta) or for
 * request params and envelopes. Features import only from this file.
 */
import type { components } from "./generated/schema";

type S = components["schemas"];

/** Decimal string, e.g. "116000.00". Never a JS number. Missing is null, not "0.00". */
export type DecimalString = string;
export type CurrencyCode = string;
/** YYYY-MM-DD */
export type DateOnly = string;
/** ISO 8601 UTC timestamp */
export type Timestamp = string;

// ---------- Enums ----------
export type DocumentType = S["DocumentType"];
export type JobStatus = S["JobStatus"];
export type FindingCategory = S["FindingCategory"];
export type FindingSourceType = S["FindingSourceType"];
export type Severity = S["Severity"];
export type FindingStatus = S["FindingStatus"];
export type ReviewAction = S["ReviewAction"];
export type ReportStatus = S["ReportStatus"];

// ---------- Envelopes ----------
export type ResponseMeta = { request_id?: string | null };
export type ItemResponse<T> = { data: T; meta?: ResponseMeta };
export type CursorPagination = S["Pagination"] & {
  /** Not returned by the v1 API; rendered only if the backend adds it. */
  total_count?: number;
};
export type ListResponse<T> = { data: T[]; pagination: CursorPagination; meta?: ResponseMeta };
export type ApiErrorDetail = { field?: string; issue?: string };
export type ApiErrorEnvelope = {
  error: { code: string; message: string; request_id?: string; details?: ApiErrorDetail[] };
};
export type ListParams = { limit?: number; cursor?: string | null };

// ---------- System ----------
export type HealthResponse = S["Health"];
export type ReadyResponse = S["Ready"];
/** GET /api/v1/meta is untyped in the schema; fields as returned by apps/api endpoints/meta.py. */
export type MetaResponse = {
  api_version?: string;
  service_version?: string;
  supported_extensions?: string[];
  max_file_size_bytes?: number;
  max_files_per_upload?: number;
  supported_currencies?: string[];
  processing?: "synchronous" | "asynchronous" | string;
  capabilities?: {
    async_processing?: boolean;
    rag?: boolean;
    pdf_export?: boolean;
    urdu_explanations?: boolean;
    llm_explanations?: boolean;
    statistical_anomalies?: boolean;
  };
  mode?: string;
};

// ---------- Businesses ----------
export type Business = S["Business"];
/** currency has a server default (PKR), so it is optional when creating. */
export type BusinessCreate = Omit<S["BusinessCreate"], "currency"> & { currency?: string };
export type BusinessListParams = ListParams & { search?: string; sector?: string };

// ---------- Uploads & jobs ----------
export type AcceptedFile = S["AcceptedFile"];
export type RejectedFile = S["RejectedFile"];
export type UploadResponse = S["UploadResult"];
/** GET /jobs/{id} is not implemented yet (processing is synchronous); kept for when a worker ships. */
export type Job = {
  job_id: string;
  status: JobStatus;
  stage?: JobStatus | null;
  progress?: { completed_units: number; total_units: number } | null;
  message?: string | null;
  report_id: string | null;
  error: { code: string; message: string } | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

// ---------- Documents ----------
export type DocumentSummary = S["Document"];
export type DocumentDetail = S["DocumentDetail"];
export type DocumentListParams = ListParams & { business_id?: string; upload_id?: string; document_type?: DocumentType; status?: string };
export type DownloadLink = S["DownloadLink"];

// ---------- Invoices & credit notes ----------
export type InvoiceSummary = S["InvoiceSummary"];
export type InvoiceDetail = S["InvoiceDetail"];
export type InvoiceLineItem = S["InvoiceLineItem"];
export type CreditNote = S["CreditNote"];
export type InvoiceListParams = ListParams & {
  business_id?: string;
  upload_id?: string;
  date_from?: DateOnly;
  date_to?: DateOnly;
  search?: string;
  reconciliation_status?: string;
};

// ---------- Findings ----------
export type FindingSummary = S["Finding"];
export type FindingDetail = S["FindingDetail"];
export type EvidenceRef = S["EvidenceRef"];
export type Explanation = S["Explanation"];
/** review_history items as built in apps/api endpoints/findings.py (typed as dict in the schema). */
export type ReviewEvent = {
  review_event_id: string;
  action: ReviewAction;
  prior_status?: FindingStatus | null;
  new_status?: FindingStatus | null;
  reason?: string | null;
  note?: string | null;
  created_at: Timestamp;
};
export type RegulatorySource = {
  source_id?: string;
  title?: string;
  issuing_authority?: string | null;
  source_url?: string | null;
  section_reference?: string | null;
  page_number?: number | null;
  effective_from?: DateOnly | null;
  excerpt?: string | null;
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
export type ReviewRequest = S["ReviewRequest"];
export type ReviewResponse = S["ReviewResult"];

// ---------- Reports ----------
export type ReportSummary = S["ReportSummary"];
export type ReportDetail = S["ReportDetail"];
export type ReportCounts = S["ReportCounts"];
export type ReportNarrative = S["ReportNarrative"];
export type NarrativeCheck = S["NarrativeCheck"];
export type NarrativeIssue = S["NarrativeIssue"];
export type AiSummary = S["AiSummary"];
export type ExplanationResult = S["ExplanationResultItem"];
export type Portfolio = S["Portfolio"];
export type PortfolioBusiness = S["PortfolioBusiness"];
/** Explanation languages the API accepts. */
export type Language = "en" | "ur";
export type ReportListParams = ListParams & { business_id?: string; status?: ReportStatus; date_from?: DateOnly; date_to?: DateOnly };
