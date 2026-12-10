/**
 * The single place where backend enum values become UI labels and tones.
 * Unknown values never crash: they render as their raw value with a neutral tone.
 * Labels follow api-specification.md §21.3 and design.md §14 terminology.
 */
import type { FindingCategory, FindingSourceType, FindingStatus, JobStatus, Severity } from "./api/contract";

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";
export type StatusView = { label: string; tone: Tone };

const humanize = (value: string) => value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const lookup = <K extends string>(map: Record<K, StatusView>, value: string | null | undefined): StatusView | null =>
  value ? (map[value as K] ?? { label: humanize(value), tone: "neutral" }) : null;

const JOB: Record<JobStatus, StatusView> = {
  queued: { label: "Queued", tone: "info" },
  validating: { label: "Validating files", tone: "info" },
  extracting: { label: "Extracting documents", tone: "info" },
  normalizing: { label: "Preparing financial records", tone: "info" },
  reconciling: { label: "Checking financial consistency", tone: "info" },
  scoring: { label: "Analyzing statistical patterns", tone: "info" },
  retrieving_evidence: { label: "Checking available regulatory sources", tone: "info" },
  generating_explanations: { label: "Preparing explanations", tone: "info" },
  persisting: { label: "Saving report", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  completed_with_warnings: { label: "Completed with warnings", tone: "warning" },
  needs_review: { label: "Requires human review", tone: "warning" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const TERMINAL_JOB_STATUSES: ReadonlySet<string> = new Set([
  "completed",
  "completed_with_warnings",
  "failed",
  "cancelled",
  "needs_review",
]);

/** Generic processing/extraction/report statuses (field values vary by resource; see design C9). */
const PROCESSING: Record<string, StatusView> = {
  ...JOB,
  uploaded: { label: "Uploaded", tone: "info" },
  validated: { label: "Validated", tone: "info" },
  processing: { label: "Processing", tone: "info" },
  pending: { label: "Pending", tone: "info" },
  partial: { label: "Partially extracted", tone: "warning" },
  reconciled: { label: "Reconciled", tone: "success" },
  mismatch: { label: "Reconciliation mismatch", tone: "warning" },
  not_evaluated: { label: "Not evaluated", tone: "neutral" },
  has_findings: { label: "Needs review", tone: "warning" },
  no_findings: { label: "No open findings", tone: "success" },
};

const FINDING_STATUS: Record<FindingStatus, StatusView> = {
  needs_review: { label: "Needs review", tone: "warning" },
  reviewed: { label: "Reviewed", tone: "info" },
  accepted: { label: "Accepted", tone: "info" },
  dismissed: { label: "Dismissed", tone: "neutral" },
  resolved: { label: "Resolved", tone: "success" },
};

/** Severity is review priority, not a verdict; high is amber, never red (design.md §3.5). */
const SEVERITY: Record<Severity, StatusView> = {
  low: { label: "Low priority", tone: "neutral" },
  medium: { label: "Medium priority", tone: "info" },
  high: { label: "High priority", tone: "warning" },
};

const CATEGORY: Record<FindingCategory, StatusView> = {
  data_quality: { label: "Data quality", tone: "info" },
  arithmetic_mismatch: { label: "Arithmetic mismatch", tone: "info" },
  date_or_reference_issue: { label: "Date or reference issue", tone: "info" },
  duplicate_candidate: { label: "Possible duplicate", tone: "info" },
  payment_reconciliation: { label: "Payment reconciliation", tone: "warning" },
  credit_note_reconciliation: { label: "Credit note reconciliation", tone: "warning" },
  statistical_anomaly: { label: "Unusual pattern", tone: "warning" },
  regulatory_finding: { label: "Regulatory evidence", tone: "neutral" },
  tax_pattern: { label: "Tax pattern", tone: "warning" },
};

const SOURCE: Record<FindingSourceType, StatusView> = {
  deterministic_rule: { label: "Rule check", tone: "neutral" },
  unsupervised_model: { label: "Statistical model", tone: "neutral" },
  supervised_model: { label: "Supervised model", tone: "neutral" },
  verified_regulatory_rule: { label: "Verified regulatory source", tone: "neutral" },
  human_review: { label: "Accountant review", tone: "neutral" },
};

export const jobStatus = (v: string | null | undefined) => lookup(JOB, v);
export const processingStatus = (v: string | null | undefined) => lookup(PROCESSING, v);
export const findingStatus = (v: string | null | undefined) => lookup(FINDING_STATUS, v);
export const severity = (v: string | null | undefined) => lookup(SEVERITY, v);
export const findingCategory = (v: string | null | undefined) => lookup(CATEGORY, v);
export const findingSource = (v: string | null | undefined) => lookup(SOURCE, v);

const DOC_TYPE: Record<string, string> = { invoice: "Invoice", credit_note: "Credit note", spreadsheet: "Spreadsheet", unknown: "Unclassified" };
export const documentTypeLabel = (v: string | null | undefined) => (v ? (DOC_TYPE[v] ?? humanize(v)) : null);

/** Category groups for the findings queue tabs (FRONTEND_DESIGN.md §6.6). */
export const FINDING_GROUPS = [
  {
    id: "quality",
    label: "Data quality & arithmetic",
    categories: ["data_quality", "arithmetic_mismatch", "date_or_reference_issue", "duplicate_candidate"],
  },
  { id: "reconciliation", label: "Reconciliation", categories: ["payment_reconciliation", "credit_note_reconciliation"] },
  { id: "tax", label: "Tax patterns", categories: ["tax_pattern"] },
  { id: "anomaly", label: "Statistical anomalies", categories: ["statistical_anomaly"] },
  { id: "regulatory", label: "Regulatory", categories: ["regulatory_finding"] },
] as const satisfies ReadonlyArray<{ id: string; label: string; categories: readonly FindingCategory[] }>;
