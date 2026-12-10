"use client";

import * as React from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  id: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right";
  /** Hidden below this breakpoint when no mobile card renderer is given. */
  hideBelow?: "md" | "lg" | "xl";
  className?: string;
};

type DataTableProps<T> = {
  caption: string;
  columns: Column<T>[];
  rows: T[] | undefined;
  getRowId: (row: T) => string;
  isPending: boolean;
  error: unknown;
  onRetry?: () => void;
  /** Rendered when the request succeeded with zero rows. */
  empty: React.ReactNode;
  /** Card renderer used below 768px instead of a compressed table (design.md §2.2). */
  mobileCard?: (row: T) => React.ReactNode;
  density?: "standard" | "compact";
  footer?: React.ReactNode;
  skeletonRows?: number;
};

const HIDE = { md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" } as const;

/**
 * Shared table foundation (adapted from ui-library data-table-with-search).
 * Pagination, filtering and sorting are the server's job; this component only renders.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowId,
  isPending,
  error,
  onRetry,
  empty,
  mobileCard,
  density = "standard",
  footer,
  skeletonRows = 6,
}: DataTableProps<T>) {
  const cellHeight = density === "compact" ? "h-11" : "h-[52px]";
  const showRows = !error && rows && rows.length > 0;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface-card">
      {error && !rows ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : isPending && !rows ? (
        <div aria-busy="true" aria-label={`Loading ${caption}`} className="divide-y divide-line">
          {Array.from({ length: skeletonRows }, (_, i) => (
            <div key={i} className={cn("flex items-center gap-6 px-4", cellHeight)}>
              <Skeleton className="h-3.5 w-1/4" />
              <Skeleton className="h-3.5 w-1/6" />
              <Skeleton className="ml-auto h-3.5 w-20" />
            </div>
          ))}
        </div>
      ) : !showRows ? (
        empty
      ) : (
        <>
          {mobileCard ? (
            <ul className="divide-y divide-line md:hidden" aria-label={caption}>
              {rows!.map((row) => (
                <li key={getRowId(row)}>{mobileCard(row)}</li>
              ))}
            </ul>
          ) : null}
          <div className={cn(mobileCard && "hidden md:block")}>
            <Table>
              <TableCaption className="sr-only">{caption}</TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {columns.map((col) => (
                    <TableHead
                      key={col.id}
                      className={cn(col.align === "right" && "text-right", !mobileCard && col.hideBelow && HIDE[col.hideBelow], col.className)}
                    >
                      {col.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows!.map((row) => (
                  <TableRow key={getRowId(row)}>
                    {columns.map((col) => (
                      <TableCell
                        key={col.id}
                        className={cn(
                          cellHeight,
                          col.align === "right" && "text-right",
                          !mobileCard && col.hideBelow && HIDE[col.hideBelow],
                          col.className,
                        )}
                      >
                        {col.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {footer && showRows ? <div className="border-t border-line px-4 py-3">{footer}</div> : null}
    </div>
  );
}
