"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LangText, LanguageToggle, T } from "@/components/ui/language-toggle";
import type { Language } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/api/errors";
import Link from "next/link";
import type * as React from "react";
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
import type { FindingDetail, RegulatorySource, ReviewEvent } from "@/lib/api/contract";
import { findingCategory, findingSource, findingStatus, severity } from "@/lib/status";
import { useFinding } from "./queries";
import { ReviewPanel } from "./review-panel";

const ACTION_LABEL: Record<string, string> = { mark_reviewed: "Marked reviewed", accept: "Accepted", dismiss: "Dismissed", resolve: "Resolved" };

/** Decimal strings get thousands separators with their decimals kept exactly (no float maths). */
const NUMERIC = /^(-?)(\d+)(\.\d+)?$/;
const groupDigits = (text: string) => {
  const m = NUMERIC.exec(text);
  return m ? `${m[1]}${m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${m[3] ?? ""}` : text;
};

const show = (v: unknown): React.ReactNode =>
  v == null ? null : typeof v === "object" ? (
    <pre className="identifier whitespace-pre-wrap text-caption">{JSON.stringify(v, null, 2)}</pre>
  ) : NUMERIC.test(String(v)) ? (
    <span className="amount">{groupDigits(String(v))}</span>
  ) : (
    String(v)
  );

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
                {(f.review_history as ReviewEvent[] | undefined)?.length ? (
                  <ol className="divide-y divide-line">
                    {(f.review_history as ReviewEvent[]).map((r) => (
                      <li key={r.review_event_id} className="px-5 py-3">
                        <p className="text-body font-medium text-ink">
                          {ACTION_LABEL[r.action] ?? r.action}
                          {r.prior_status && r.new_status && r.prior_status !== r.new_status ? (
                            <span className="ml-2 font-normal text-ink-muted">
                              {findingStatus(r.prior_status)?.label} → {findingStatus(r.new_status)?.label}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-caption text-ink-muted">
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

const humanize = (k: string) => k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const entries = (o: Record<string, unknown> | null | undefined) => (o ? Object.entries(o).filter(([, v]) => v != null) : []);

/** Generic label/value rendering for the untyped calculation, inputs and model payloads. */
function Values({ data }: { data: Record<string, unknown> | null | undefined }) {
  const items = entries(data);
  if (!items.length) return null;
  return <DefinitionList columns={2} items={items.map(([k, v]) => ({ label: humanize(k), value: show(v) }))} />;
}

function AnomalySection({ f }: { f: FindingDetail }) {
  if (f.category !== "statistical_anomaly") return null;
  return (
    <Section title="Statistical pattern" description="An unusual pattern is a prompt to check, not evidence of wrongdoing">
      <div className="flex flex-col gap-4">
        <DefinitionList
          columns={2}
          items={[
            {
              label: f.score_type ? `Score (${f.score_type.replace(/_/g, " ")})` : "Anomaly score",
              value: f.anomaly_score != null ? <span className="identifier">{String(f.anomaly_score)}</span> : null,
            },
            { label: "Model run", value: f.model_run_id ? <Identifier value={f.model_run_id} /> : null },
          ]}
        />
        <p className="text-caption text-ink-muted">Scores rank records against this batch. They are not probabilities of fraud or error.</p>
        <Values data={f.model_details} />
      </div>
    </Section>
  );
}

function Evidence({ f }: { f: FindingDetail }) {
  const hasCalc = entries(f.calculation).length > 0;
  const hasInputs = entries(f.inputs).length > 0;
  if (!hasCalc && !hasInputs && !f.evidence?.length && !f.rule_description) return null;
  return (
    <Section title="Evidence">
      <div className="flex flex-col gap-5">
        {f.rule_description ? <p className="text-body text-ink-secondary">{f.rule_description}</p> : null}
        {hasCalc ? (
          <div>
            <p className="mb-2 text-label font-medium text-ink">Calculation</p>
            <Values data={f.calculation} />
          </div>
        ) : null}
        {hasInputs ? (
          <div>
            <p className="mb-2 text-label font-medium text-ink">Inputs</p>
            <Values data={f.inputs} />
          </div>
        ) : null}
        {f.evidence?.length ? (
          <ul className="flex flex-col gap-3">
            {f.evidence.map((e, i) => (
              <li key={i} className="rounded-control border border-line p-3">
                <p className="text-label font-medium text-ink">
                  {humanize(e.field_name ?? "source")}
                  <span className="ml-2 font-normal text-ink-muted">
                    {[e.source_page != null && `Page ${e.source_page}`, e.source_sheet && `Sheet ${e.source_sheet}`, e.source_row != null && `Row ${e.source_row}`]
                      .filter(Boolean)
                      .join(" · ")}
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
  const sources = (f.explanation?.regulatory_sources ?? []) as RegulatorySource[];
  if (f.category !== "regulatory_finding" && !sources.length) return null;
  const established = f.regulatory_support_status === "established";
  return (
    <Section title="Regulatory sources">
      {!sources.length || !established ? (
        <InlineAlert tone="info" title="Regulatory support not established">
          No verified source supports a regulatory conclusion for this finding. Treat it as an internal consistency issue.
        </InlineAlert>
      ) : null}
      {sources.length ? (
        <ul className="mt-4 flex flex-col gap-3">
          {sources.map((s, i) => (
            <li key={s.source_id ?? i} className="rounded-control border border-line p-3">
              <p className="text-body font-medium text-ink">
                {s.source_url ? (
                  <a href={s.source_url} target="_blank" rel="noreferrer noopener" className="text-brand-700 hover:underline">
                    {s.title ?? s.source_url}
                  </a>
                ) : (
                  (s.title ?? "Untitled source")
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
  const [language, setLanguage] = useState<Language>("en");
  const queryClient = useQueryClient();
  const ask = useMutation({
    mutationFn: () => api.explainFindings(f.report_id, [f.finding_id], language),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["findings"] }),
  });
  const ex = language === "ur" ? f.explanation_ur : f.explanation;
  const done = ex?.status === "generated" && ex.explanation;
  const failed = ask.isSuccess && ask.data?.[0]?.status !== "generated";
  return (
    <Section
      title="Explanation"
      description="Written by an AI model from the evidence above, and checked so it adds no figures or verdicts. Verify it against the source."
      actions={<LanguageToggle value={language} onChange={(v) => { setLanguage(v); ask.reset(); }} />}
    >
      {done ? (
        <div className="flex flex-col gap-3 text-body text-ink">
          <LangText language={language} className="flex flex-col gap-3">
            <p className="whitespace-pre-line">
              <T language={language} text={ex.explanation ?? ""} />
            </p>
            {ex.evidence_summary ? (
              <p className="whitespace-pre-line text-ink-secondary">
                <T language={language} text={ex.evidence_summary} />
              </p>
            ) : null}
            {ex.recommended_checks?.length ? (
              <div>
                <p className="text-label font-medium text-ink">{language === "ur" ? "تجویز کردہ جانچ" : "Recommended checks"}</p>
                <ul className="mt-1 list-disc ps-5 text-ink-secondary">
                  {ex.recommended_checks.map((c) => (
                    <li key={c}>
                      <T language={language} text={c} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </LangText>
          {ex.model ? (
            <p className="text-caption text-ink-muted">
              Model <span className="identifier">{[ex.provider, ex.model].filter(Boolean).join(" / ")}</span>
              {ex.generated_at ? (
                <>
                  {" · "}
                  <TimestampDisplay value={ex.generated_at} />
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body text-ink-secondary">
            {failed || ex?.status === "unavailable"
              ? "An explanation isn't available right now. The finding and its evidence above are complete without it."
              : language === "ur"
                ? "Get a plain-language explanation of this finding in Urdu."
                : "Get a plain-language explanation of this finding."}
          </p>
          <Button variant="secondary" onClick={() => ask.mutate()} loading={ask.isPending}>
            {failed || ex?.status === "unavailable" ? "Try again" : language === "ur" ? "Explain in Urdu" : "Explain this finding"}
          </Button>
          {ask.isError ? <p className="text-caption text-danger-700">{errorMessage(ask.error)}</p> : null}
        </div>
      )}
    </Section>
  );
}
