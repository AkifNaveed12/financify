"use client";

import Link from "next/link";
import { TimestampDisplay, DateDisplay } from "@/components/data/date-display";
import { DefinitionList } from "@/components/data/definition-list";
import { Identifier } from "@/components/data/identifier";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { DetailFrame } from "@/components/layout/detail-frame";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { buttonVariants } from "@/components/ui/button";
import { useBusinessContext } from "@/hooks/use-business-context";
import type { FindingDetail } from "@/lib/api/contract";
import { findingCategory, findingSource, findingStatus, severity } from "@/lib/status";
import { useFinding } from "./queries";
import { ReviewPanel } from "./review-panel";

const ACTION_LABEL: Record<string, string> = { mark_reviewed: "Marked reviewed", accept: "Accepted", dismiss: "Dismissed", resolve: "Resolved" };

const show = (v: unknown) => (v == null ? null : typeof v === "object" ? <pre className="identifier whitespace-pre-wrap text-caption">{JSON.stringify(v, null, 2)}</pre> : String(v));

export function FindingDetailScreen({ findingId }: { findingId: string }) {
  const query = useFinding(findingId);
  const { withBusiness } = useBusinessContext();
  const base = [{ label: "Findings", href: withBusiness("/findings") }];

  return (
    <DetailFrame crumbs={[...base, { label: "Finding" }]} query={query}>
      {(f) => (
        <>
          <PageHeader
            breadcrumbs={<Breadcrumbs items={[...base, { label: f.title }]} />}
            title={f.title}
            description={f.summary ?? undefined}
            meta={
              <>
                <StatusBadge view={findingStatus(f.status)} />
                <StatusBadge view={severity(f.severity)} icon={false} />
                <span className="text-caption text-ink-muted">
                  {findingCategory(f.category)?.label} · {findingSource(f.source_type)?.label}
                </span>
              </>
            }
            actions={
              f.document_id ? (
                <Link href={withBusiness(`/documents/${f.document_id}`)} className={buttonVariants({ variant: "secondary" })}>
                  Source document
                </Link>
              ) : undefined
            }
          />
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="flex flex-col gap-6 xl:col-span-2">
              {f.expected_value || f.observed_value || f.difference ? (
                <Section title="Values compared">
                  <dl className="grid gap-4 sm:grid-cols-3">
                    {[
                      ["Expected", f.expected_value],
                      ["Observed", f.observed_value],
                      ["Difference", f.difference],
                    ].map(([label, v]) => (
                      <div key={label} className="rounded-control border border-line bg-surface-subtle/50 p-3">
                        <dt className="text-caption text-ink-muted">{label}</dt>
                        <dd className="mt-1 text-h4 font-semibold text-ink">
                          <Money amount={v} currency={f.currency} mono />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Section>
              ) : null}
              <AnomalySection f={f} />
              <Evidence f={f} />
              <Regulatory f={f} />
              <Explanation f={f} />
            </div>
            <div className="flex flex-col gap-6">
              <ReviewPanel findingId={f.finding_id} status={f.status} />
              <Section title="Provenance">
                <DefinitionList
                  columns={1}
                  items={[
                    { label: "Rule", value: f.rule_id ? <Identifier value={`${f.rule_id}${f.rule_version ? ` v${f.rule_version}` : ""}`} /> : null },
                    { label: "Model run", value: f.model_run_id ? <Identifier value={f.model_run_id} /> : null },
                    { label: "Report", value: f.report_id ? <Link className="text-brand-700 hover:underline" href={withBusiness(`/reports/${f.report_id}`)}>Open report</Link> : null },
                    { label: "Raised", value: <TimestampDisplay value={f.created_at} /> },
                  ]}
                />
              </Section>
              <Section title="Review history" bodyClassName="p-0">
                {f.review_history?.length ? (
                  <ol className="divide-y divide-line">
                    {f.review_history.map((r) => (
                      <li key={r.review_event_id} className="px-5 py-3">
                        <p className="text-body font-medium text-ink">{ACTION_LABEL[r.action] ?? r.action}</p>
                        <p className="text-caption text-ink-muted">
                          {r.actor ? `${r.actor} · ` : ""}
                          <TimestampDisplay value={r.created_at} />
                        </p>
                        {r.reason ? <p className="mt-1 text-body text-ink-secondary">Reason: {r.reason}</p> : null}
                        {r.note ? <p className="mt-1 text-body text-ink-secondary">{r.note}</p> : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="px-5 py-5 text-body text-ink-muted">No decisions recorded yet.</p>
                )}
              </Section>
            </div>
          </div>
        </>
      )}
    </DetailFrame>
  );
}

function AnomalySection({ f }: { f: FindingDetail }) {
  if (f.category !== "statistical_anomaly") return null;
  return (
    <Section title="Statistical pattern" description="An unusual pattern is a prompt to check, not evidence of wrongdoing">
      <div className="flex flex-col gap-4">
        <DefinitionList
          columns={3}
          items={[
            { label: f.score_type ? `Score (${f.score_type.replace(/_/g, " ")})` : "Anomaly score", value: f.anomaly_score != null ? <span className="identifier">{String(f.anomaly_score)}</span> : null },
            { label: "Rank in batch", value: f.anomaly_rank ?? null },
            { label: "Model", value: f.model ? <Identifier value={`${f.model.name} ${f.model.version}`} /> : null },
          ]}
        />
        <p className="text-caption text-ink-muted">Scores rank records against this batch. They are not probabilities of fraud or error.</p>
        {f.feature_evidence?.length ? (
          <ul className="divide-y divide-line rounded-control border border-line">
            {f.feature_evidence.map((e) => (
              <li key={e.feature} className="flex items-center justify-between gap-4 px-4 py-2.5 text-body">
                <span className="text-ink-secondary">{e.feature.replace(/_/g, " ")}</span>
                <span className="identifier text-ink">
                  {e.value ?? "—"}
                  {e.reference ? <span className="ml-2 text-ink-muted">vs {e.reference}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Section>
  );
}

function Evidence({ f }: { f: FindingDetail }) {
  const calc = f.calculation_details && Object.keys(f.calculation_details).length ? f.calculation_details : null;
  if (!calc && !f.evidence?.length) return null;
  return (
    <Section title="Evidence">
      <div className="flex flex-col gap-4">
        {calc ? (
          <DefinitionList columns={2} items={Object.entries(calc).map(([k, v]) => ({ label: k.replace(/_/g, " "), value: show(v) }))} />
        ) : null}
        {f.evidence?.length ? (
          <ul className="flex flex-col gap-3">
            {f.evidence.map((e, i) => (
              <li key={i} className="rounded-control border border-line p-3">
                <p className="text-label font-medium text-ink">
                  {(e.field_name ?? e.evidence_type ?? "Evidence").replace(/_/g, " ")}
                  <span className="ml-2 font-normal text-ink-muted">
                    {[e.source_page != null && `Page ${e.source_page}`, e.source_sheet && `Sheet ${e.source_sheet}`, e.source_row != null && `Row ${e.source_row}`].filter(Boolean).join(" · ")}
                  </span>
                </p>
                {e.source_text ? <p className="identifier mt-1 text-caption text-ink-secondary">{e.source_text}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Section>
  );
}

function Regulatory({ f }: { f: FindingDetail }) {
  if (f.category !== "regulatory_finding" && !f.regulatory_sources?.length) return null;
  const established = f.regulatory_support_status === "established";
  return (
    <Section title="Regulatory sources">
      {!f.regulatory_sources?.length || !established ? (
        <InlineAlert tone="info" title="Regulatory support not established">
          No verified source supports a regulatory conclusion for this finding. Treat it as an internal consistency issue.
        </InlineAlert>
      ) : null}
      {f.regulatory_sources?.length ? (
        <ul className="mt-4 flex flex-col gap-3">
          {f.regulatory_sources.map((s) => (
            <li key={s.source_id} className="rounded-control border border-line p-3">
              <p className="text-body font-medium text-ink">
                {s.source_url ? (
                  <a href={s.source_url} target="_blank" rel="noreferrer noopener" className="text-brand-700 hover:underline">
                    {s.title}
                  </a>
                ) : (
                  s.title
                )}
              </p>
              <p className="text-caption text-ink-muted">
                {[s.issuing_authority, s.section_reference, s.page_number != null && `p. ${s.page_number}`].filter(Boolean).join(" · ")}
                {s.effective_from ? (
                  <>
                    {" · effective "}
                    <DateDisplay value={s.effective_from} />
                  </>
                ) : null}
              </p>
              {s.excerpt ? <blockquote className="mt-2 border-l-2 border-line-strong pl-3 text-body text-ink-secondary">{s.excerpt}</blockquote> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

function Explanation({ f }: { f: FindingDetail }) {
  const ex = f.explanation;
  if (!ex) return null;
  const summary = Array.isArray(ex.evidence_summary) ? ex.evidence_summary : ex.evidence_summary ? [ex.evidence_summary] : [];
  return (
    <Section title="Explanation" description="Written by an AI model from the evidence above. Check it against the source documents.">
      {ex.status !== "completed" || !ex.explanation ? (
        <p className="text-body text-ink-muted">Explanation status: {ex.status.replace(/_/g, " ")}.</p>
      ) : (
        <div className="flex flex-col gap-3 text-body text-ink">
          <p className="whitespace-pre-line">{ex.explanation}</p>
          {summary.length ? (
            <ul className="ml-4 list-disc text-ink-secondary">
              {summary.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : null}
          {ex.recommended_checks?.length ? (
            <div>
              <p className="text-label font-medium text-ink">Recommended checks</p>
              <ul className="ml-4 mt-1 list-disc text-ink-secondary">
                {ex.recommended_checks.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </Section>
  );
}
