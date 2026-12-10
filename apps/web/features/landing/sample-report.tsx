"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ReportNarrativeView } from "@/features/reports/report-narrative";
import type { ReportDetail } from "@/lib/api/contract";
import { SiteFooter, SiteHeader } from "./landing-page";
import sample from "./sample-report.json";

const report = sample as unknown as ReportDetail;

/** Public, read-only copy of a real report: the synthetic demo workbook as processed in production. */
export function SampleReport() {
  return (
    <div className="min-h-screen bg-surface-app">
      <SiteHeader cta={false} />
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label text-ink-muted">
              <Link href="/" className="underline-offset-4 hover:underline">
                Financeify
              </Link>{" "}
              / Sample report
            </p>
            <h1 className="mt-1 text-h1 font-semibold text-brand-950">
              Review of a synthetic sales workbook
            </h1>
            <p className="mt-1 max-w-[70ch] text-body text-ink-secondary">
              Three fictional businesses, 3 Jul to 24 Sep 2026. This is the
              unedited report Financeify produced for the file, read-only.
            </p>
          </div>
          <Link
            href="/sign-up"
            className={buttonVariants({ variant: "primary" })}
          >
            Review your own files
          </Link>
        </div>
        <div className="mt-8">
          <ReportNarrativeView report={report} n={report.narrative!} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
