"use client";

import Link from "next/link";
import { TimestampDisplay } from "@/components/data/date-display";
import { DefinitionList } from "@/components/data/definition-list";
import { Identifier } from "@/components/data/identifier";
import { NotAvailable } from "@/components/data/not-available";
import { StatusBadge } from "@/components/data/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { DetailFrame } from "@/components/layout/detail-frame";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { buttonVariants } from "@/components/ui/button";
import { useBusinessContext } from "@/hooks/use-business-context";
import { processingStatus } from "@/lib/status";
import { useReport } from "./queries";
import { ReportNarrativeView } from "./report-narrative";
import { reportPeriod } from "./reports-screen";

const COUNTS = [
  ["documents_processed", "Documents processed"],
  ["invoices_found", "Invoices"],
  ["credit_notes_found", "Credit notes"],
  ["rule_findings", "Rule findings"],
  ["statistical_anomalies", "Statistical anomalies"],
  ["documents_needing_review", "Documents needing review"],
] as const;

export function ReportDetailScreen({ reportId }: { reportId: string }) {
  const query = useReport(reportId);
  const { withBusiness } = useBusinessContext();
  const base = [{ label: "Reports", href: withBusiness("/reports") }];

  return (
    <DetailFrame crumbs={[...base, { label: "Report" }]} query={query}>
      {(r) => (
        <>
          <PageHeader
            breadcrumbs={<Breadcrumbs items={[...base, { label: r.business.name }]} />}
            title={`${r.business.name} report`}
            description={reportPeriod(r) ?? "Period not stated"}
            meta={<StatusBadge view={processingStatus(r.status)} />}
            actions={
              <Link href={withBusiness(`/findings?report_id=${r.report_id}`)} className={buttonVariants({ variant: "primary" })}>
                Review findings
              </Link>
            }
          />
          <div className="flex flex-col gap-6">
            {r.narrative ? (
              <ReportNarrativeView report={r} n={r.narrative} findingHref={(id) => withBusiness(`/findings/${id}`)} />
            ) : null}
            {r.narrative ? null : <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
              {COUNTS.map(([key, label]) => (
                <div key={key} className="bg-surface-card px-4 py-4">
                  <dt className="text-caption text-ink-muted">{label}</dt>
                  <dd className="mt-1 text-h2 font-semibold text-ink">{r.summary?.[key] ?? <NotAvailable />}</dd>
                </div>
              ))}
            </dl>}
            {!r.narrative && r.data_quality_warnings.length ? (
              <InlineAlert tone="warning" title="Data quality warnings">
                <ul>
                  {r.data_quality_warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </InlineAlert>
            ) : null}
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title="Limitations" description="What this kind of analysis cannot tell you">
                {r.limitations.length ? (
                  <ul className="ml-4 list-disc text-body text-ink-secondary">
                    {r.limitations.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body text-ink-muted">No limitations were reported.</p>
                )}
              </Section>
              <Section title="How this report was produced">
                <DefinitionList
                  columns={1}
                  items={[
                    { label: "Rule set", value: r.rule_set_version ? <Identifier value={r.rule_set_version} /> : null },
                    { label: "Model runs", value: r.model_run_ids.length ? r.model_run_ids.map((id) => <Identifier key={id} value={id} className="block" />) : null },
                    { label: "Report ID", value: <Identifier value={r.report_id} className="text-caption" /> },
                    { label: "Created", value: <TimestampDisplay value={r.created_at} /> },
                  ]}
                />
              </Section>
            </div>
          </div>
        </>
      )}
    </DetailFrame>
  );
}
