"use client";

import * as React from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";

/** Shared loading and error handling for detail pages. */
export function DetailFrame<T>({
  crumbs,
  query,
  children,
}: {
  crumbs: Crumb[];
  query: { data?: T; error: unknown; isPending: boolean; refetch: () => unknown };
  children: (data: T) => React.ReactNode;
}) {
  if (query.data) return <>{children(query.data)}</>;
  return (
    <>
      <Breadcrumbs items={crumbs} />
      {query.error ? (
        <div className="mt-6 rounded-card border border-line bg-surface-card">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96" />
          <Skeleton className="mt-4 h-48 w-full" />
        </div>
      )}
    </>
  );
}
