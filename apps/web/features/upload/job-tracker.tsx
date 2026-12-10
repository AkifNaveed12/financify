"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/data/status-badge";
import { ErrorState } from "@/components/feedback/error-state";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api/endpoints";
import { jobPollInterval } from "@/lib/api/upload";
import { jobStatus, TERMINAL_JOB_STATUSES } from "@/lib/status";

/** Polls GET /jobs/{id} until a terminal state. Shows a percentage only when the API measures work units. */
export function JobTracker({ jobId, withBusiness }: { jobId: string; withBusiness: (href: string) => string }) {
  const [startedAt] = useState(() => Date.now());
  const job = useQuery({
    queryKey: ["jobs", jobId],
    queryFn: ({ signal }) => api.job(jobId, signal),
    refetchInterval: (q) =>
      q.state.data && TERMINAL_JOB_STATUSES.has(q.state.data.status) ? false : jobPollInterval(Date.now() - startedAt),
  });

  const j = job.data;
  const terminal = j ? TERMINAL_JOB_STATUSES.has(j.status) : false;
  const queryClient = useQueryClient();
  useEffect(() => {
    // New documents, invoices, findings and reports exist now: refresh every cached list.
    if (terminal) queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "jobs" });
  }, [terminal, queryClient]);

  if (job.error && !job.data) return <ErrorState error={job.error} onRetry={() => job.refetch()} title="Processing status unavailable" />;
  const progress = j?.progress && j.progress.total_units > 0 ? j.progress : null;

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge view={jobStatus(j?.stage ?? j?.status ?? "queued")} />
        {!terminal ? <span className="text-caption text-ink-muted">Checking for updates automatically.</span> : null}
      </div>
      {progress ? (
        <div>
          <div
            role="progressbar"
            aria-label="Processing progress"
            aria-valuemin={0}
            aria-valuemax={progress.total_units}
            aria-valuenow={progress.completed_units}
            className="h-2 overflow-hidden rounded-full bg-neutral-100"
          >
            <div className="h-full bg-brand-600 transition-[width]" style={{ width: `${(progress.completed_units / progress.total_units) * 100}%` }} />
          </div>
          <p className="mt-1 text-caption text-ink-muted">
            {progress.completed_units} of {progress.total_units} units processed
          </p>
        </div>
      ) : null}
      {j?.message ? <p className="text-body text-ink-secondary">{j.message}</p> : null}
      {j?.error ? (
        <InlineAlert tone="danger" title="Processing failed">
          {j.error.message}
        </InlineAlert>
      ) : null}
      {j?.report_id ? (
        <div>
          <Link href={withBusiness(`/reports/${j.report_id}`)} className={buttonVariants({ variant: "primary" })}>
            Open report
          </Link>
        </div>
      ) : null}
    </div>
  );
}
