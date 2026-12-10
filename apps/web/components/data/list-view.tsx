"use client";

import * as React from "react";
import type { ListResponse } from "@/lib/api/contract";
import { DataTable, type Column } from "./data-table";
import { Pagination } from "./pagination";

type Pager = { pageIndex: number; hasPrevious: boolean; previous: () => void; next: (c: string | null | undefined) => void };

/** DataTable wired to a cursor-paginated list query. */
export function ListView<T>({
  caption,
  noun,
  query,
  pager,
  columns,
  getRowId,
  empty,
  mobileCard,
}: {
  caption: string;
  noun: string;
  query: { data?: ListResponse<T>; isPending: boolean; error: unknown; refetch: () => unknown };
  pager: Pager;
  columns: Column<T>[];
  getRowId: (row: T) => string;
  empty: React.ReactNode;
  mobileCard?: (row: T) => React.ReactNode;
}) {
  const rows = query.data?.data;
  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={rows}
      getRowId={getRowId}
      isPending={query.isPending}
      error={query.error}
      onRetry={() => query.refetch()}
      empty={empty}
      mobileCard={mobileCard}
      footer={
        <Pagination
          noun={noun}
          shown={rows?.length ?? 0}
          pageIndex={pager.pageIndex}
          hasPrevious={pager.hasPrevious}
          hasMore={Boolean(query.data?.pagination.has_more)}
          totalCount={query.data?.pagination.total_count}
          onPrevious={pager.previous}
          onNext={() => pager.next(query.data?.pagination.next_cursor)}
        />
      }
    />
  );
}

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3">{children}</div>;
}
