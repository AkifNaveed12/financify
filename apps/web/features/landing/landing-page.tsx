import { Plus } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { buttonVariants } from "@/components/ui/button";
import type { ReportDetail } from "@/lib/api/contract";
import { cn } from "@/lib/utils";
import {
  LEFT_ALONE_ROWS,
  SALES_COLUMNS,
  SALES_NUMERIC,
  SALES_ROWS,
  TAX_COLUMNS,
  TAX_NUMERIC,
  TAX_ROWS,
} from "./ledger-data";
import { Sheet, SheetTabs } from "./ledger";
import sample from "./sample-report.json";

const report = sample as unknown as ReportDetail;
const n = report.narrative!;

export function SiteHeader({ cta = true }: { cta?: boolean }) {
  return (
    <header className="border-b border-line bg-surface-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <BrandMark href="/" />
        <nav aria-label="Site" className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/sign-in"
            className="rounded-control px-2 py-2 text-label font-medium whitespace-nowrap text-ink-secondary hover:text-ink sm:px-3"
          >
            Sign in
          </Link>
          {cta ? (
            <Link
              href="/sample-report"
              className={buttonVariants({ variant: "primary" })}
            >
              Try a sample report
            </Link>
          ) : (
            <Link
              href="/sign-up"
              className={buttonVariants({ variant: "secondary" })}
            >
              Sign up free
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-caption text-ink-muted sm:flex-row sm:justify-between sm:px-8">
        <p>
          Every figure on this page comes from a synthetic demo workbook of
          three fictional businesses.
        </p>
        <p>
          Financeify is a review assistant for accountants. It is not affiliated
          with FBR.
        </p>
      </div>
    </footer>
  );
}

const BOUNDARIES = [
  [
    "It does not call anything fraud.",
    "Flags are review prompts for a qualified accountant, never a verdict.",
  ],
  [
    "It is not an FBR product.",
    "It does not predict audits, and it makes no statutory conclusion.",
  ],
  [
    "The AI never adds a number.",
    "Its summary is rejected if it contains a figure or a verdict the checks did not produce.",
  ],
  [
    "Missing stays missing.",
    "A blank column is reported as not checked. It is never filled with zero.",
  ],
];

const FAQ = [
  [
    "Which files can I upload?",
    "Text PDFs of invoices and credit notes, ZIPs of them, and Excel or CSV sales ledgers, including workbooks with several businesses and a monthly input-tax sheet. Scanned PDFs are marked for manual review; there is no OCR yet.",
  ],
  [
    "What exactly is checked?",
    "Thirteen deterministic checks: required fields, line, subtotal, tax and total arithmetic, payments and balances, credit-note links and limits, duplicate numbers, dates, currency, and input tax against the business's other months and against its output tax.",
  ],
  [
    "What does the AI do?",
    "It writes a short summary of results that already exist. Every number in it is checked against the report before it is shown; if it fails, the report appears without it.",
  ],
  [
    "Who can see my clients' files?",
    "Only your workspace. Files are stored privately, downloads use links that expire in two minutes, and every database table enforces workspace isolation.",
  ],
  [
    "Does it replace my review?",
    "No. It tells you where to look and what it could not check. You record the decision on each item: accept, resolve or dismiss with a reason.",
  ],
];

export function LandingPage() {
  const notRun = n.checks.filter(
    (c) => c.outcome === "not_run" || c.outcome === "partial",
  );
  return (
    <div className="min-h-screen bg-surface-app">
      <SiteHeader />
      <main>
        <section
          aria-labelledby="hero-title"
          className="mx-auto max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16"
        >
          <h1
            id="hero-title"
            className="text-[clamp(2.25rem,5.2vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.025em] text-balance text-brand-950"
          >
            Every flag points to its row.
          </h1>
          <p className="mt-4 max-w-[58ch] text-body-lg text-ink-secondary">
            Upload a client&apos;s invoices and sales workbook. Financeify
            checks every line and writes a review that names the sheet, the row
            and the amount, and says plainly what it could not check.
          </p>
          <div
            className="mt-8 rounded-panel border border-line bg-surface-subtle/60"
            id="ledger"
          >
            <SheetTabs
              label="Sheets in the sample workbook"
              file="Synthetic invoice demo.xlsx"
              notice={{
                text: `${notRun.length} of ${n.checks.length} checks could not run on this workbook, because columns such as amount paid and due date are missing.`,
                action: "See what was not checked",
                tabId: "not-checked",
              }}
              tabs={[
                {
                  id: "sales",
                  label: "Sales invoices",
                  content: (
                    <Sheet
                      caption="Sales invoices, rows 21 to 27 of the synthetic workbook, with review notes"
                      columns={SALES_COLUMNS}
                      numeric={SALES_NUMERIC}
                      rows={SALES_ROWS}
                    />
                  ),
                },
                {
                  id: "tax",
                  label: "Input tax",
                  content: (
                    <Sheet
                      caption="Monthly input tax, rows 6 to 14, with review notes"
                      columns={TAX_COLUMNS}
                      numeric={TAX_NUMERIC}
                      rows={TAX_ROWS}
                    />
                  ),
                },
                {
                  id: "not-checked",
                  label: `Not checked (${notRun.length})`,
                  content: (
                    <ul className="divide-y divide-line bg-surface-card">
                      {notRun.map((c) => (
                        <li
                          key={c.rule_id}
                          className="grid gap-1 px-5 py-3 sm:grid-cols-[minmax(0,18rem)_1fr] sm:gap-6"
                        >
                          <span className="text-body font-medium text-ink">
                            {c.name}
                          </span>
                          <span className="text-body text-ink-secondary">
                            {c.not_run_reasons.length
                              ? c.not_run_reasons
                                  .map((r) => `${r.reason} (${r.count})`)
                                  .join("; ")
                              : "Required inputs were missing."}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ),
                },
              ]}
            />
          </div>
          <p className="mt-3 text-caption text-ink-muted">
            Synthetic workbook: 36 invoices and 2 credit notes for three
            fictional businesses, July to September 2026.
          </p>
        </section>

        <section
          aria-labelledby="alone-title"
          className="mx-auto mt-24 max-w-6xl px-5 sm:px-8"
        >
          <h2 id="alone-title" className="text-h1 font-semibold text-brand-950">
            It also knows what to leave alone.
          </h2>
          <p className="mt-3 max-w-[60ch] text-body-lg text-ink-secondary">
            A repeated price is not a duplicate, and a credit note is matched by
            the reference written on it. Quiet rows stay quiet, so the ones that
            are flagged are worth your time.
          </p>
          <div className="mt-8 overflow-hidden rounded-panel border border-line bg-surface-subtle/60">
            <Sheet
              caption="Sales invoices rows 6, 10 and 11, confirmed by the checks"
              columns={SALES_COLUMNS}
              numeric={SALES_NUMERIC}
              rows={LEFT_ALONE_ROWS}
            />
          </div>
        </section>

        <section
          aria-labelledby="how-title"
          className="mx-auto mt-24 max-w-6xl px-5 sm:px-8"
        >
          <h2 id="how-title" className="text-h1 font-semibold text-brand-950">
            From upload to a written review.
          </h2>
          <p className="mt-3 max-w-[62ch] text-body-lg text-ink-secondary">
            Drop in PDFs, a ZIP, or the client&apos;s workbook. Every sheet is
            read, each business in it is checked separately, and the review is
            written from the results, so you can hand it over as it is.
          </p>
          <div className="mt-8 overflow-hidden rounded-panel border border-line bg-surface-card">
            <p className="border-b border-line px-6 py-3 text-caption text-ink-secondary">
              <span className="identifier text-ink">
                {n.inputs[0]?.filename}
              </span>
              <span className="text-ink-muted"> · </span>
              {n.inputs[0]?.detail}
            </p>
            <div className="px-6 py-6 sm:px-8">
              <p className="text-h3 font-semibold text-balance text-ink">
                {n.headline}
              </p>
              <ul className="mt-3 flex max-w-[72ch] flex-col gap-1 text-body text-ink-secondary">
                {n.overview.slice(1, 4).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="mt-4 text-caption text-ink-muted">
                From the sample report. Its AI-written summary is shown only
                after every figure in it is checked against these results.
              </p>
              <Link
                href="/sample-report"
                className={cn(buttonVariants({ variant: "primary" }), "mt-6")}
              >
                Read the full sample report
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="bounds-title"
          className="mx-auto mt-24 max-w-6xl px-5 sm:px-8"
        >
          <h2
            id="bounds-title"
            className="text-h1 font-semibold text-brand-950"
          >
            What it will never tell you.
          </h2>
          <dl className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {BOUNDARIES.map(([t, d]) => (
              <div key={t} className="border-t border-line-strong pt-4">
                <dt className="text-h4 font-semibold text-ink">{t}</dt>
                <dd className="mt-1 max-w-[52ch] text-body text-ink-secondary">
                  {d}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          aria-labelledby="faq-title"
          className="mx-auto mt-24 max-w-3xl px-5 sm:px-8"
        >
          <h2 id="faq-title" className="text-h1 font-semibold text-brand-950">
            Questions accountants ask
          </h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-h4 font-semibold text-ink marker:hidden">
                  {q}
                  <Plus
                    aria-hidden
                    className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-45"
                  />
                </summary>
                <p className="mt-2 max-w-[65ch] text-body text-ink-secondary">
                  {a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="close-title"
          className="mx-auto mt-24 mb-24 max-w-6xl px-5 sm:px-8"
        >
          <div className="rounded-panel border border-line bg-surface-card px-6 py-10 sm:px-12">
            <h2
              id="close-title"
              className="max-w-[24ch] text-h1 font-semibold text-balance text-brand-950"
            >
              See the whole review before you upload anything.
            </h2>
            <p className="mt-3 max-w-[56ch] text-body-lg text-ink-secondary">
              The sample report is the real output for the synthetic workbook
              above: every check, every flagged row, and everything it could not
              check.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/sample-report"
                className={buttonVariants({ variant: "primary" })}
              >
                Try a sample report
              </Link>
              <Link
                href="/sign-up"
                className={buttonVariants({ variant: "secondary" })}
              >
                Sign up free
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
