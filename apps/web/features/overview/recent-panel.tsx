"use client";

import { ArrowRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { Skeleton } from "@/components/ui/skeleton";

type RecentPanelProps<T> = {
  title: string;
  description: string;
  viewAllHref: string;
  query: { data?: { data: T[]; pagination: { has_more: boolean } }; isPending: boolean; error: unknown; refetch: () => unknown };
  getId: (row: T) => string;
  renderRow: (row: T) => React.ReactNode;
  empty: { icon: LucideIcon; title: string; description: string; action?: React.ReactNode };
};

/** A titled list of the most recent items from one endpoint, with honest loading, error and empty states. */
export function RecentPanel<T>({ title, description, viewAllHref, query, getId, renderRow, empty }: RecentPanelProps<T>) {
  const rows = query.data?.data;
  return (
    <section className="flex min-w-0 flex-col rounded-card border border-line bg-surface-card" aria-label={title}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-h4 font-semibold text-ink">{title}</h2>
          <p className="text-caption text-ink-muted">{description}</p>
        </div>
        <Link href={viewAllHref} className="flex shrink-0 items-center gap-1 text-label font-medium text-brand-700 hover:underline">
          View all
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <div className="flex-1">
        {query.error && !rows ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} className="py-8" />
        ) : query.isPending && !rows ? (
          <ul aria-busy="true" aria-label={`Loading ${title}`} className="divide-y divide-line">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="ml-auto h-3.5 w-16" />
              </li>
            ))}
          </ul>
        ) : !rows || rows.length === 0 ? (
          <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.action} className="py-8" />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={getId(row)}>{renderRow(row)}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
