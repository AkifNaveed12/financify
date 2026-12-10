"use client";

import { FileChartColumn, Files, Upload } from "lucide-react";
import Link from "next/link";
import { DefinitionList } from "@/components/data/definition-list";
import { TimestampDisplay } from "@/components/data/date-display";
import { Identifier } from "@/components/data/identifier";
import { StatusBadge } from "@/components/data/status-badge";
import { ErrorState } from "@/components/feedback/error-state";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocuments } from "@/features/documents/queries";
import { RecentPanel } from "@/features/overview/recent-panel";
import { useReports } from "@/features/reports/queries";
import { formatDate } from "@/lib/format/date";
import { processingStatus } from "@/lib/status";
import { useBusiness } from "./queries";

export function BusinessDetailScreen({ businessId }: { businessId: string }) {
  const business = useBusiness(businessId);
  const reports = useReports({ business_id: businessId, limit: 5 });
  const documents = useDocuments({ business_id: businessId, limit: 5 });
  const scoped = (href: string) => `${href}${href.includes("?") ? "&" : "?"}business=${encodeURIComponent(businessId)}`;
  const crumbs = <Breadcrumbs items={[{ label: "Businesses", href: "/businesses" }, { label: business.data?.name ?? "Business" }]} />;

  if (business.error) {
    return (
      <>
        {crumbs}
        <div className="mt-6 rounded-card border border-line bg-surface-card">
          <ErrorState error={business.error} onRetry={() => business.refetch()} />
        </div>
      </>
    );
  }

  const b = business.data;
  return (
    <>
      <PageHeader
        breadcrumbs={crumbs}
        title={b ? b.name : <Skeleton className="h-8 w-64" />}
        description={b?.sector ?? undefined}
        actions={
          <Link href={scoped("/upload")} className={buttonVariants({ variant: "primary" })}>
            <Upload aria-hidden />
            Upload documents
          </Link>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <Section title="Details" className="xl:col-span-1">
          {b ? (
            <DefinitionList
              columns={1}
              items={[
                { label: "Sector", value: b.sector },
                { label: "Reporting currency", value: b.currency ? <span className="identifier">{b.currency}</span> : null },
                { label: "External reference", value: b.external_reference ? <Identifier value={b.external_reference} /> : null },
                { label: "Business ID", value: <Identifier value={b.business_id} className="text-caption" /> },
                { label: "Added", value: <TimestampDisplay value={b.created_at} /> },
                { label: "Last updated", value: <TimestampDisplay value={b.updated_at} /> },
              ]}
            />
          ) : (
            <div className="flex flex-col gap-4" aria-busy="true">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          )}
        </Section>

        <div className="flex flex-col gap-6 xl:col-span-2">
          <RecentPanel
            title="Reports"
            description="Most recent analysis reports for this business."
            viewAllHref={scoped("/reports")}
            query={reports}
            getId={(r) => r.report_id}
            empty={{ icon: FileChartColumn, title: "No reports yet", description: "Reports appear after this business's documents are processed." }}
            renderRow={(r) => (
              <Link href={scoped(`/reports/${r.report_id}`)} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-subtle/60">
                <p className="min-w-0 flex-1 text-body text-ink">
                  {r.period.start_date || r.period.end_date
                    ? `${formatDate(r.period.start_date) ?? "—"} – ${formatDate(r.period.end_date) ?? "—"}`
                    : "Period not stated"}
                </p>
                <StatusBadge view={processingStatus(r.status)} />
              </Link>
            )}
          />
          <RecentPanel
            title="Documents"
            description="Most recent files uploaded for this business."
            viewAllHref={scoped("/documents")}
            query={documents}
            getId={(d) => d.document_id}
            empty={{ icon: Files, title: "No documents uploaded", description: "Upload invoices, payment records or credit notes to begin." }}
            renderRow={(d) => (
              <Link href={scoped(`/documents/${d.document_id}`)} className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-subtle/60">
                <p className="min-w-0 flex-1 truncate text-body font-medium text-ink" title={d.original_filename}>
                  {d.original_filename}
                </p>
                <StatusBadge view={processingStatus(d.extraction_status)} />
              </Link>
            )}
          />
        </div>
      </div>
    </>
  );
}
