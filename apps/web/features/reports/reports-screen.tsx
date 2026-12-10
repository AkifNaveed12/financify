"use client";

import { FileChartColumn } from "lucide-react";
import Link from "next/link";
import { TimestampDisplay } from "@/components/data/date-display";
import { FilterSelect } from "@/components/data/filter-select";
import { FilterBar, ListView } from "@/components/data/list-view";
import { StatusBadge } from "@/components/data/status-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { useBusinessContext } from "@/hooks/use-business-context";
import { useListState } from "@/hooks/use-list-state";
import type { ReportDetail, ReportStatus } from "@/lib/api/contract";
import { formatDate } from "@/lib/format/date";
import { processingStatus } from "@/lib/status";
import { useReports } from "./queries";

export const reportPeriod = (r: Pick<ReportDetail, "period">) =>
  r.period.start_date || r.period.end_date ? `${formatDate(r.period.start_date) ?? "—"} – ${formatDate(r.period.end_date) ?? "—"}` : null;

export function ReportsScreen() {
  const { businessId, withBusiness } = useBusinessContext();
  const { filters, setFilter, params, pager } = useListState({ status: "" });
  const query = useReports({ business_id: businessId, limit: 25, cursor: pager.cursor, status: params.status as ReportStatus | undefined });
  const href = (id: string) => withBusiness(`/reports/${id}`);

  return (
    <>
      <PageHeader title="Reports" description="One report per processed upload, with its findings, warnings and limitations." />
      <FilterBar>
        <FilterSelect
          label="Status"
          value={filters.status}
          onChange={(v) => setFilter("status", v)}
          options={["completed", "completed_with_warnings", "needs_review", "failed"].map((v) => ({ value: v, label: processingStatus(v)!.label }))}
        />
      </FilterBar>
      <ListView
        caption="Reports"
        noun="reports"
        query={query}
        pager={pager}
        getRowId={(r) => r.report_id}
        columns={[
          {
            id: "business",
            header: "Business",
            cell: (r) => (
              <Link href={href(r.report_id)} className="font-medium text-ink hover:text-brand-700 hover:underline">
                {r.business.name}
              </Link>
            ),
          },
          { id: "created", header: "Created", cell: (r) => <TimestampDisplay value={r.created_at} /> },
          { id: "status", header: "Status", cell: (r) => <StatusBadge view={processingStatus(r.status)} /> },
        ]}
        mobileCard={(r) => (
          <Link href={href(r.report_id)} className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-surface-subtle/60">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{r.business.name}</p>
              <p className="text-caption text-ink-muted">
                <TimestampDisplay value={r.created_at} />
              </p>
            </div>
            <StatusBadge view={processingStatus(r.status)} />
          </Link>
        )}
        empty={
          <EmptyState
            icon={FileChartColumn}
            title={filters.status ? "No reports with this status" : "No reports yet"}
            description={filters.status ? "Clear the filter to see every report." : "Reports are created when uploaded documents finish processing."}
          />
        }
      />
    </>
  );
}
