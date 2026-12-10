"use client";

import { FileChartColumn, Files, ScanSearch, Upload } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/data/status-badge";
import { TimestampDisplay } from "@/components/data/date-display";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { useDocuments } from "@/features/documents/queries";
import { useFindings } from "@/features/findings/queries";
import { useReports } from "@/features/reports/queries";
import { useBusinessContext } from "@/hooks/use-business-context";
import { documentTypeLabel, findingCategory, processingStatus, severity } from "@/lib/status";
import { LatestReportSummary, PortfolioTable, usePortfolio } from "./portfolio";
import { RecentPanel } from "./recent-panel";

const LIMIT = 5;

export function OverviewScreen() {
  const { businessId, withBusiness } = useBusinessContext();
  const scope = { business_id: businessId, limit: LIMIT };
  const findings = useFindings({ ...scope, status: "needs_review", sort: "severity", limit: businessId ? LIMIT : 8 });
  const portfolio = usePortfolio();
  const clientName = (id: string) => portfolio.data?.businesses.find((b) => b.business_id === id)?.name;
  const reports = useReports(scope);
  const documents = useDocuments(scope);

  const uploadAction = (
    <Link href={withBusiness("/upload")} className={buttonVariants({ variant: "primary" })}>
      <Upload aria-hidden />
      Upload documents
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Overview"
        description={
          businessId
            ? "The latest report and what needs review for this business."
            : "Every client, ordered by what needs review first. Choose a client to see its own overview."
        }
        actions={uploadAction}
      />

      <div className="mb-6 flex flex-col gap-6">
        {businessId ? <LatestReportSummary businessId={businessId} withBusiness={withBusiness} /> : <PortfolioTable />}
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <RecentPanel
            title={businessId ? "Needs review" : "Most urgent across clients"}
            description="Findings waiting for an accountant's decision, most serious first."
            viewAllHref={withBusiness("/findings?status=needs_review")}
            query={findings}
            getId={(f) => f.finding_id}
            empty={{
              icon: ScanSearch,
              title: "No findings waiting for review",
              description: "Findings appear here after documents are processed.",
            }}
            renderRow={(f) => (
              <Link
                href={withBusiness(`/findings/${f.finding_id}`)}
                className="flex flex-col gap-2 px-5 py-4 hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-ink">{f.title}</p>
                  <p className="mt-0.5 text-caption text-ink-muted">
                    {!businessId && clientName(f.business_id) ? `${clientName(f.business_id)} · ` : ""}
                    {findingCategory(f.category)?.label}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <StatusBadge view={severity(f.severity)} icon={false} />
                  <span className="text-caption text-ink-muted">
                    <TimestampDisplay value={f.created_at} />
                  </span>
                </div>
              </Link>
            )}
          />
        </div>

        <div className="xl:col-span-2">
          <RecentPanel
            title="Recent reports"
            description="Analysis reports generated from uploads."
            viewAllHref={withBusiness("/reports")}
            query={reports}
            getId={(r) => r.report_id}
            empty={{
              icon: FileChartColumn,
              title: "No reports yet",
              description: "Upload invoices, payment records or credit notes to generate the first report.",
              action: uploadAction,
            }}
            renderRow={(r) => (
              <Link href={withBusiness(`/reports/${r.report_id}`)} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-subtle/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-ink">{r.business.name}</p>
                  <p className="mt-0.5 text-caption text-ink-muted">
                    <TimestampDisplay value={r.created_at} />
                  </p>
                </div>
                <StatusBadge view={processingStatus(r.status)} />
              </Link>
            )}
          />
        </div>

        <div className="xl:col-span-5">
          <RecentPanel
            title="Recent documents"
            description="Latest files received for review."
            viewAllHref={withBusiness("/documents")}
            query={documents}
            getId={(d) => d.document_id}
            empty={{
              icon: Files,
              title: "No documents uploaded",
              description: "Supported files: PDF, Excel, CSV and ZIP archives.",
            }}
            renderRow={(d) => (
              <Link
                href={withBusiness(`/documents/${d.document_id}`)}
                className="flex flex-col gap-2 px-5 py-3.5 hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:gap-4"
              >
                <p className="min-w-0 flex-1 truncate text-body font-medium text-ink" title={d.original_filename}>
                  {d.original_filename}
                </p>
                <div className="flex shrink-0 items-center gap-3 text-caption text-ink-muted">
                  <span>{documentTypeLabel(d.document_type)}</span>
                  <StatusBadge view={processingStatus(d.extraction_status)} />
                  <TimestampDisplay value={d.created_at} />
                </div>
              </Link>
            )}
          />
        </div>
      </div>
    </>
  );
}
