"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/data/status-badge";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { LangText, LanguageToggle, T } from "@/components/ui/language-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AiSummary,
  Language,
  NarrativeCheck,
  NarrativeIssue,
  ReportDetail,
  ReportNarrative,
} from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";
import { severity, type StatusView } from "@/lib/status";

const OUTCOME: Record<NarrativeCheck["outcome"], StatusView> = {
  passed: { label: "Passed", tone: "success" },
  partial: { label: "Partly run", tone: "info" },
  issues: { label: "Issues found", tone: "warning" },
  not_run: { label: "Not run", tone: "neutral" },
};

/** The AI summary is generated once on first view and cached by the API; failures retry on the next view. */
function useAiSummary(report: ReportDetail, language: Language) {
  const cached = language === "ur" ? report.ai_summary_ur : report.ai_summary;
  return useQuery<AiSummary>({
    queryKey: ["reports", "summary", report.report_id, language],
    queryFn: () => api.reportSummary(report.report_id, language),
    initialData: cached ?? undefined,
    staleTime: Infinity,
    retry: false,
  });
}

function AiSummaryBlock({ report }: { report: ReportDetail }) {
  const [language, setLanguage] = useState<Language>("en");
  const q = useAiSummary(report, language);
  return (
    <AiSummaryPanel
      s={q.data}
      language={language}
      toggle={<LanguageToggle value={language} onChange={setLanguage} label="Summary language" />}
      loading={q.isPending || q.isFetching}
      onRetry={() => q.refetch()}
    />
  );
}

/** Presentational: also used read-only (public sample report) with a stored summary and no query. */
function AiSummaryPanel({
  s,
  language = "en",
  toggle,
  loading = false,
  onRetry,
}: {
  s?: AiSummary | null;
  language?: Language;
  toggle?: React.ReactNode;
  loading?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div className="mt-5 rounded-card border border-brand-100 bg-brand-50 px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-label font-semibold text-brand-800">AI summary</h3>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-caption text-brand-700">
            Written from the results above; every figure is checked against them.
          </p>
          {toggle}
        </div>
      </div>
      {loading ? (
        <div className="mt-3 flex flex-col gap-2" aria-live="polite">
          <span className="sr-only">
            {language === "ur" ? "Writing the Urdu summary…" : "Writing a summary from the results…"}
          </span>
          <Skeleton className="h-4 w-full bg-brand-100" />
          <Skeleton className="h-4 w-11/12 bg-brand-100" />
          <Skeleton className="h-4 w-3/4 bg-brand-100" />
        </div>
      ) : s?.status === "generated" && s.summary ? (
        <>
          <LangText language={language} className="mt-2 max-w-[75ch]">
            <p className="text-body text-ink">
              <T language={language} text={s.summary} />
            </p>
            {s.key_points.length ? (
              <ul className="mt-3 flex list-disc flex-col gap-1 ps-5 text-body text-ink-secondary">
                {s.key_points.map((k) => (
                  <li key={k}>
                    <T language={language} text={k} />
                  </li>
                ))}
              </ul>
            ) : null}
          </LangText>
          {s.model && onRetry ? (
            <p className="mt-3 text-caption text-ink-muted">Model: {s.model}</p>
          ) : null}
        </>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="text-body text-ink-secondary">
            An AI summary isn&apos;t available right now. The report is complete
            without it.
          </p>
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function IssueRow({ issue, href }: { issue: NarrativeIssue; href?: string }) {
  const values = [
    ["Expected", issue.expected],
    ["Found", issue.observed],
    ["Difference", issue.difference],
  ].filter(([, v]) => v) as [string, string][];
  return (
    <li className="grid gap-x-4 gap-y-2 px-5 py-4 sm:grid-cols-[9.5rem_1fr]">
      <div>
        <StatusBadge view={severity(issue.severity)} />
      </div>
      <div className="min-w-0">
        {href ? (
          <Link
            href={href}
            className="text-body font-semibold text-ink underline-offset-4 hover:underline"
          >
            {issue.title}
          </Link>
        ) : (
          <p className="text-body font-semibold text-ink">{issue.title}</p>
        )}
        {issue.what ? (
          <p className="mt-1 max-w-[75ch] text-body text-ink-secondary">
            {issue.what}
          </p>
        ) : null}
        {issue.where ? (
          <p className="mt-1 text-caption text-ink-muted">
            Location: <span className="text-ink-secondary">{issue.where}</span>
          </p>
        ) : null}
        {values.length ? (
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            {values.map(([label, v]) => (
              <div key={label} className="flex gap-2 text-caption">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="amount font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </li>
  );
}

function ChecksTable({ checks }: { checks: NarrativeCheck[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-body">
        <thead className="border-b border-line text-caption text-ink-muted">
          <tr>
            <th scope="col" className="px-5 py-2 font-medium">
              Check
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Result
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2 text-right sm:table-cell font-medium"
            >
              Passed
            </th>
            <th
              scope="col"
              className="hidden px-3 py-2 text-right sm:table-cell font-medium"
            >
              Issues
            </th>
            <th
              scope="col"
              className="hidden px-5 py-2 text-right font-medium sm:table-cell"
            >
              Not run
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {checks.map((c) => (
            <tr key={c.rule_id} className="align-top">
              <td className="px-5 py-3">
                <p className="font-medium text-balance text-ink">{c.name}</p>
                <p className="text-caption text-ink-muted">{c.family}</p>
                <p className="amount mt-0.5 text-caption text-ink-secondary sm:hidden">
                  {c.passed.toLocaleString("en-US")} passed ·{" "}
                  {(c.failed + c.needs_review).toLocaleString("en-US")} issues ·{" "}
                  {c.not_evaluated.toLocaleString("en-US")} not run
                </p>
                {c.not_run_reasons.length ? (
                  <details className="mt-1 text-caption text-ink-secondary">
                    <summary className="cursor-pointer text-brand-700 underline-offset-4 hover:underline">
                      Why it didn&apos;t run everywhere
                    </summary>
                    <ul className="mt-1 ml-4 list-disc">
                      {c.not_run_reasons.map((r) => (
                        <li key={r.reason}>
                          {r.reason}{" "}
                          <span className="amount text-ink-muted">
                            ({r.count.toLocaleString("en-US")})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </td>
              <td className="px-3 py-3">
                <StatusBadge view={OUTCOME[c.outcome]} />
              </td>
              <td className="amount hidden px-3 py-3 text-right sm:table-cell">
                {c.passed.toLocaleString("en-US")}
              </td>
              <td className="amount hidden px-3 py-3 text-right sm:table-cell">
                {(c.failed + c.needs_review).toLocaleString("en-US")}
              </td>
              <td className="amount hidden px-5 py-3 text-right sm:table-cell">
                {c.not_evaluated.toLocaleString("en-US")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Bullets({ items, ordered }: { items: string[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";
  return (
    <List
      className={`ml-5 flex max-w-[75ch] flex-col gap-2 text-body text-ink-secondary ${ordered ? "list-decimal" : "list-disc"}`}
    >
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </List>
  );
}

export function ReportNarrativeView({
  report,
  n,
  findingHref,
}: {
  report: ReportDetail;
  n: ReportNarrative;
  /** Omit for a public, read-only report (no links into the workspace). */
  findingHref?: (id: string) => string;
}) {
  const ruleIssues = n.issues.filter(
    (i) => i.source_type === "deterministic_rule",
  );
  const signals = n.issues.filter(
    (i) => i.source_type !== "deterministic_rule",
  );
  return (
    <div className="flex flex-col gap-6">
      <Section title="Summary">
        <p className="max-w-[60ch] text-h3 font-semibold text-balance text-ink">
          {n.headline}
        </p>
        <div className="mt-3 flex max-w-[75ch] flex-col gap-2 text-body text-ink-secondary">
          {n.overview.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
        {findingHref ? (
          <AiSummaryBlock report={report} />
        ) : (
          <AiSummaryPanel s={report.ai_summary} />
        )}
      </Section>

      <Section
        title="Issues to review"
        description={
          ruleIssues.length
            ? `${ruleIssues.length} found by the checks, most serious first.`
            : "The checks that ran found nothing that needs review."
        }
        bodyClassName="p-0"
      >
        {ruleIssues.length ? (
          <ul className="divide-y divide-line">
            {ruleIssues.map((i) => (
              <IssueRow
                key={i.finding_id}
                issue={i}
                href={findingHref?.(i.finding_id)}
              />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-body text-ink-secondary">
            Nothing needs correcting in what was checked. See below for checks
            that could not run.
          </p>
        )}
      </Section>

      {signals.length ? (
        <Section
          title="Statistical signals"
          description="Unusual patterns compared with a reference. They are prompts to look, not errors."
          bodyClassName="p-0"
        >
          <ul className="divide-y divide-line">
            {signals.map((i) => (
              <IssueRow
                key={i.finding_id}
                issue={i}
                href={findingHref?.(i.finding_id)}
              />
            ))}
          </ul>
        </Section>
      ) : null}

      <Section
        title="What we checked"
        description="Every check, and how many documents it applied to."
        bodyClassName="p-0"
      >
        <ChecksTable checks={n.checks} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="What we couldn't check">
          {n.not_checked.length ? (
            <Bullets items={n.not_checked} />
          ) : (
            <p className="text-body text-ink-secondary">
              Every check ran on every document it applies to.
            </p>
          )}
        </Section>
        <Section title="Next steps">
          <Bullets items={n.next_steps} ordered />
        </Section>
      </div>

      <Section title="Files read" bodyClassName="p-0">
        <ul className="divide-y divide-line">
          {n.inputs.map((f) => (
            <li key={f.filename} className="px-5 py-3">
              <p className="text-body font-medium text-ink">{f.filename}</p>
              <p className="mt-0.5 text-caption text-ink-secondary">
                {f.detail}
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
