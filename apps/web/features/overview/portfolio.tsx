"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import Link from "next/link";
import { TimestampDisplay } from "@/components/data/date-display";
import { StatusBadge } from "@/components/data/status-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { Section } from "@/components/layout/section";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useReport, useReports } from "@/features/reports/queries";
import type { PortfolioBusiness } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";
import { processingStatus, severity, type StatusView } from "@/lib/status";

const withLabel = (v: StatusView | null, label: string): StatusView => ({ tone: v?.tone ?? "neutral", label });

export function usePortfolio() {
  return useQuery({ queryKey: ["portfolio"], queryFn: ({ signal }) => api.portfolio(signal) });
}

function OpenCounts({ b }: { b: PortfolioBusiness }) {
  const o = b.open_findings;
  if (!o.total) return <span className="text-caption text-ink-muted">Nothing open</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {o.high ? <StatusBadge view={withLabel(severity("high"), `${o.high} high`)} icon={false} /> : null}
      {o.medium ? <StatusBadge view={withLabel(severity("medium"), `${o.medium} medium`)} icon={false} /> : null}
      {o.low ? <StatusBadge view={withLabel(severity("low"), `${o.low} low`)} icon={false} /> : null}
    </span>
  );
}

/** Firm view: every client, most urgent first, from GET /portfolio. */
export function PortfolioTable() {
  const q = usePortfolio();
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} title="Client overview unavailable" />;
  const d = q.data;
  return (
    <Section
      title="Clients"
      description={
        d
          ? d.open_findings.total
            ? `${d.open_findings.total} items need review across ${d.businesses.filter((b) => b.open_findings.total).length} of ${d.businesses.length} clients: ${d.open_findings.high} high, ${d.open_findings.medium} medium, ${d.open_findings.low} low.`
            : `Nothing needs review across ${d.businesses.length} clients.`
          : "Loading clients…"
      }
      bodyClassName="p-0"
    >
      {!d ? (
        <div className="flex flex-col gap-3 p-5" aria-hidden>
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-11/12" />
          <Skeleton className="h-5 w-4/5" />
        </div>
      ) : !d.businesses.length ? (
        <EmptyState
          icon={Building2}
          title="No client businesses yet"
          description="Add a business for each client, then upload their invoices and sales workbook."
          action={
            <Link href="/businesses" className={buttonVariants({ variant: "primary" })}>
              Add a business
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body">
            <caption className="sr-only">Client businesses ordered by open findings</caption>
            <thead className="border-b border-line text-caption text-ink-muted">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">Client</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Needs review</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Latest report</th>
                <th scope="col" className="hidden px-3 py-2.5 font-medium lg:table-cell">Checks run</th>
                <th scope="col" className="hidden px-5 py-2.5 text-right font-medium md:table-cell">Documents</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.businesses.map((b) => (
                <tr key={b.business_id} className="hover:bg-surface-subtle/60">
                  <td className="px-5 py-3">
                    <Link
                      href={`/dashboard?business=${b.business_id}`}
                      className="font-medium text-ink hover:text-brand-700 hover:underline"
                    >
                      {b.name}
                    </Link>
                    {b.last_upload_at ? (
                      <p className="text-caption text-ink-muted">
                        Last upload <TimestampDisplay value={b.last_upload_at} />
                      </p>
                    ) : (
                      <p className="text-caption text-ink-muted">No uploads yet</p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <OpenCounts b={b} />
                  </td>
                  <td className="px-3 py-3">
                    {b.latest_report ? (
                      <Link
                        href={`/reports/${b.latest_report.report_id}?business=${b.business_id}`}
                        className="flex flex-wrap items-center gap-2 hover:underline"
                      >
                        <StatusBadge view={processingStatus(b.latest_report.status)} />
                        <span className="text-caption text-ink-muted">
                          <TimestampDisplay value={b.latest_report.created_at} />
                        </span>
                      </Link>
                    ) : (
                      <span className="text-caption text-ink-muted">None yet</span>
                    )}
                  </td>
                  <td className="amount hidden px-3 py-3 text-ink-secondary lg:table-cell">
                    {b.latest_report && b.latest_report.checks_total
                      ? `${b.latest_report.checks_ran} of ${b.latest_report.checks_total}`
                      : "—"}
                  </td>
                  <td className="amount hidden px-5 py-3 text-right text-ink-secondary md:table-cell">{b.documents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

/** Business view: the latest report's own headline and overview, straight from its narrative. */
export function LatestReportSummary({ businessId, withBusiness }: { businessId: string; withBusiness: (h: string) => string }) {
  const list = useReports({ business_id: businessId, limit: 1 });
  const latestId = list.data?.data[0]?.report_id;
  return latestId ? <LatestReportBody id={latestId} withBusiness={withBusiness} /> : null;
}

function LatestReportBody({ id, withBusiness }: { id: string; withBusiness: (h: string) => string }) {
  const q = useReport(id);
  const r = q.data;
  const n = r?.narrative;
  if (!r || !n) return null;
  const ran = n.checks.filter((c) => c.outcome !== "not_run").length;
  return (
    <Section
      title="Latest report"
      description={
        <>
          <TimestampDisplay value={r.created_at} /> · {ran} of {n.checks.length} checks ran
        </>
      }
      actions={
        <Link href={withBusiness(`/reports/${r.report_id}`)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
          Open report
        </Link>
      }
    >
      <p className="max-w-[70ch] text-h4 font-semibold text-balance text-ink">{n.headline}</p>
      <ul className="mt-2 flex max-w-[75ch] flex-col gap-1 text-body text-ink-secondary">
        {n.overview.slice(1).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Section>
  );
}
