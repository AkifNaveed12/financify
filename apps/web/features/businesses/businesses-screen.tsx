"use client";

import { Building2, Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useState } from "react";
import { DataTable, type Column } from "@/components/data/data-table";
import { TimestampDisplay } from "@/components/data/date-display";
import { NotAvailable } from "@/components/data/not-available";
import { Pagination } from "@/components/data/pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { useCursorPager } from "@/hooks/use-cursor-pager";
import type { Business } from "@/lib/api/contract";
import { CreateBusinessDialog } from "./create-business-dialog";
import { useBusinesses } from "./queries";

const PAGE_SIZE = 25;

const columns: Column<Business>[] = [
  {
    id: "name",
    header: "Business",
    cell: (b) => (
      <Link href={`/businesses/${b.business_id}`} className="font-medium text-ink hover:text-brand-700 hover:underline">
        {b.name}
      </Link>
    ),
  },
  { id: "sector", header: "Sector", cell: (b) => b.sector ?? <NotAvailable /> },
  { id: "currency", header: "Currency", cell: (b) => (b.currency ? <span className="identifier">{b.currency}</span> : <NotAvailable />) },
  { id: "created", header: "Added", cell: (b) => <TimestampDisplay value={b.created_at} />, hideBelow: "lg" },
];

export function BusinessesScreen() {
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search.trim());
  const pager = useCursorPager();
  const { reset } = pager;
  const query = useBusinesses({ limit: PAGE_SIZE, cursor: pager.cursor, search: deferred || undefined });

  useEffect(() => reset(), [deferred, reset]);

  const rows = query.data?.data;

  return (
    <>
      <PageHeader title="Businesses" description="The SMEs whose financial records you review." actions={<CreateBusinessDialog />} />

      <div className="mb-4 flex max-w-sm items-center">
        <label htmlFor="business-search" className="sr-only">
          Search businesses
        </label>
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500" aria-hidden />
          <Input
            id="business-search"
            type="search"
            placeholder="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <DataTable
        caption="Businesses"
        columns={columns}
        rows={rows}
        getRowId={(b) => b.business_id}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        mobileCard={(b) => (
          <Link href={`/businesses/${b.business_id}`} className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-surface-subtle/60">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{b.name}</p>
              <p className="text-caption text-ink-muted">{b.sector ?? "Sector not set"}</p>
            </div>
            <span className="identifier text-caption text-ink-muted">{b.currency ?? "—"}</span>
          </Link>
        )}
        empty={
          deferred ? (
            <EmptyState icon={Search} title="No matching businesses" description={`Nothing matches “${deferred}”. Check the spelling or clear the search.`} />
          ) : (
            <EmptyState
              icon={Building2}
              title="No businesses yet"
              description="Add a business before uploading its invoices, payment records and credit notes."
              action={<CreateBusinessDialog />}
            />
          )
        }
        footer={
          <Pagination
            noun="businesses"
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
    </>
  );
}
