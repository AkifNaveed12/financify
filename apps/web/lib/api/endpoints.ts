import { apiRequest, getItem, getList } from "./client";
import type {
  Business,
  BusinessCreate,
  BusinessListParams,
  DocumentDetail,
  DocumentListParams,
  DocumentSummary,
  DownloadLink,
  FindingDetail,
  FindingListParams,
  FindingSummary,
  HealthResponse,
  InvoiceDetail,
  InvoiceListParams,
  InvoiceSummary,
  Job,
  MetaResponse,
  ReadyResponse,
  AiSummary,
  ExplanationResult,
  Language,
  Portfolio,
  ReportDetail,
  ReportListParams,
  ReportSummary,
  ReviewRequest,
  ReviewResponse,
} from "./contract";

/** One function per public endpoint in api-specification.md §7. Nothing else. */
export const api = {
  health: (signal?: AbortSignal) => apiRequest<HealthResponse>("/health", { signal }),
  ready: (signal?: AbortSignal) => apiRequest<ReadyResponse>("/ready", { signal }),
  meta: (signal?: AbortSignal) => getItem<MetaResponse>("/api/v1/meta", undefined, signal),

  businesses: (params: BusinessListParams, signal?: AbortSignal) =>
    getList<Business>("/api/v1/businesses", params, signal),
  business: (id: string, signal?: AbortSignal) => getItem<Business>(`/api/v1/businesses/${encodeURIComponent(id)}`, undefined, signal),
  createBusiness: (body: BusinessCreate) =>
    apiRequest<{ data: Business }>("/api/v1/businesses", { method: "POST", body }).then((r) => r.data),

  job: (id: string, signal?: AbortSignal) => getItem<Job>(`/api/v1/jobs/${encodeURIComponent(id)}`, undefined, signal),

  documents: (params: DocumentListParams, signal?: AbortSignal) =>
    getList<DocumentSummary>("/api/v1/documents", params, signal),
  document: (id: string, signal?: AbortSignal) =>
    getItem<DocumentDetail>(`/api/v1/documents/${encodeURIComponent(id)}`, undefined, signal),

  /** Short-lived signed URL for the original file. */
  documentDownload: (id: string) =>
    getItem<DownloadLink>(`/api/v1/documents/${encodeURIComponent(id)}/download`),

  invoices: (params: InvoiceListParams, signal?: AbortSignal) =>
    getList<InvoiceSummary>("/api/v1/invoices", params, signal),
  invoice: (id: string, signal?: AbortSignal) =>
    getItem<InvoiceDetail>(`/api/v1/invoices/${encodeURIComponent(id)}`, undefined, signal),

  findings: (params: FindingListParams, signal?: AbortSignal) =>
    getList<FindingSummary>("/api/v1/findings", params, signal),
  finding: (id: string, signal?: AbortSignal) =>
    getItem<FindingDetail>(`/api/v1/findings/${encodeURIComponent(id)}`, undefined, signal),
  reviewFinding: (id: string, body: ReviewRequest) =>
    apiRequest<{ data: ReviewResponse }>(`/api/v1/findings/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body,
    }).then((r) => r.data),

  reports: (params: ReportListParams, signal?: AbortSignal) => getList<ReportSummary>("/api/v1/reports", params, signal),
  report: (id: string, signal?: AbortSignal) =>
    getItem<ReportDetail>(`/api/v1/reports/${encodeURIComponent(id)}`, undefined, signal),
  /** Generates (once, then cached server-side) the validated AI summary of a report. */
  reportSummary: (id: string, language: Language = "en") =>
    apiRequest<{ data: AiSummary }>(`/api/v1/reports/${encodeURIComponent(id)}/summary`, {
      method: "POST",
      query: { language },
      timeoutMs: 60_000,
    }).then((r) => r.data),
  /** AI explanation of findings from their stored evidence; validated server-side. */
  explainFindings: (reportId: string, findingIds: string[], language: Language = "en") =>
    apiRequest<{ data: ExplanationResult[] }>(`/api/v1/analysis/${encodeURIComponent(reportId)}/explanations`, {
      method: "POST",
      body: { finding_ids: findingIds, language },
      timeoutMs: 60_000,
    }).then((r) => r.data),
  portfolio: (signal?: AbortSignal) => getItem<Portfolio>("/api/v1/portfolio", undefined, signal),
};
