"use client";

import { ScanSearch } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { TimestampDisplay } from "@/components/data/date-display";
import { FilterSelect } from "@/components/data/filter-select";
import { FilterBar, ListView } from "@/components/data/list-view";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { PageHeader } from "@/components/layout/page-header";
import { useBusinessContext } from "@/hooks/use-business-context";
import { useListState } from "@/hooks/use-list-state";
import type { FindingListParams } from "@/lib/api/contract";
import { FINDING_GROUPS, findingCategory, findingSource, findingStatus, severity } from "@/lib/status";
import { useFindings } from "./queries";

const opts = (values: string[], view: (v: string) => { label: string } | null) => values.map((v) => ({ value: v, label: view(v)?.label ?? v }));

export function FindingsScreen() {
  const sp = useSearchParams();
  const { businessId, withBusiness } = useBusinessContext();
  const { filters, setFilter, params, pager } = useListState({
    status: sp.get("status") ?? "",
    category: sp.get("category") ?? "",
    severity: "",
    source_type: "",
  });
  const documentId = sp.get("document_id") ?? undefined;
  const reportId = sp.get("report_id") ?? undefined;
  const query = useFindings({
    business_id: businessId,
    document_id: documentId,
    report_id: reportId,
    limit: 25,
    cursor: pager.cursor,
    ...(params as Partial<FindingListParams>),
  });
  const href = (id: string) => withBusiness(`/findings/${id}`);
  const filtered = Object.keys(params).length > 0;

  return (
    <>
      <PageHeader
        title="Findings"
        description="Issues raised by rule checks, reconciliation, statistical models and regulatory sources. Each one needs an accountant's decision."
      />
      {documentId || reportId ? (
        <InlineAlert tone="info" title={documentId ? "Showing findings for one document" : "Showing findings for one report"} className="mb-4">
          <Link href={withBusiness("/findings")} className="font-semibold underline">
            Show all findings
          </Link>
        </InlineAlert>
      ) : null}
      <FilterBar>
        <FilterSelect label="Status" value={filters.status} onChange={(v) => setFilter("status", v)} options={opts(["needs_review", "reviewed", "accepted", "dismissed", "resolved"], findingStatus)} />
        <div className="flex flex-col gap-1">
          <label htmlFor="finding-category" className="text-caption font-medium text-ink-muted">
            Category
          </label>
          <select
            id="finding-category"
            value={filters.category}
            onChange={(e) => setFilter("category", e.target.value)}
            className="h-9 min-w-52 rounded-control border border-line-strong bg-surface-card px-3 text-label text-ink"
          >
            <option value="">All categories</option>
            {FINDING_GROUPS.map((g) => (
              <optgroup key={g.id} label={g.label}>
                {g.categories.map((c) => (
                  <option key={c} value={c}>
                    {findingCategory(c)?.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <FilterSelect label="Priority" value={filters.severity} onChange={(v) => setFilter("severity", v)} options={opts(["high", "medium", "low"], severity)} />
        <FilterSelect
          label="Source"
          value={filters.source_type}
          onChange={(v) => setFilter("source_type", v)}
          options={opts(["deterministic_rule", "unsupervised_model", "supervised_model", "verified_regulatory_rule", "human_review"], findingSource)}
        />
      </FilterBar>
      <ListView
        caption="Findings"
        noun="findings"
        query={query}
        pager={pager}
        getRowId={(f) => f.finding_id}
        columns={[
          {
            id: "title",
            header: "Finding",
            cell: (f) => (
              <Link href={href(f.finding_id)} className="block max-w-[28rem] hover:text-brand-700">
                <span className="block truncate font-medium text-ink hover:underline">{f.title}</span>
                <span className="text-caption text-ink-muted">
                  {findingCategory(f.category)?.label} · {findingSource(f.source_type)?.label}
                </span>
              </Link>
            ),
          },
          { id: "priority", header: "Priority", cell: (f) => <StatusBadge view={severity(f.severity)} icon={false} /> },
          { id: "difference", header: "Difference", align: "right", cell: (f) => <Money amount={f.difference} currency={f.currency} mono />, hideBelow: "lg" },
          { id: "status", header: "Status", cell: (f) => <StatusBadge view={findingStatus(f.status)} /> },
          { id: "created", header: "Raised", cell: (f) => <TimestampDisplay value={f.created_at} />, hideBelow: "xl" },
        ]}
        mobileCard={(f) => (
          <Link href={href(f.finding_id)} className="flex flex-col gap-2 px-4 py-3.5 hover:bg-surface-subtle/60">
            <span className="font-medium text-ink">{f.title}</span>
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge view={findingStatus(f.status)} />
              <StatusBadge view={severity(f.severity)} icon={false} />
            </span>
          </Link>
        )}
        empty={
          <EmptyState
            icon={ScanSearch}
            title={filtered ? "No findings match these filters" : "No findings yet"}
            description={filtered ? "Change or clear the filters." : "Findings appear after uploaded documents are processed."}
          />
        }
      />
    </>
  );
}
