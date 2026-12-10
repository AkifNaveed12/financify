"use client";

import { ReceiptText, Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { DateDisplay } from "@/components/data/date-display";
import { FilterSelect } from "@/components/data/filter-select";
import { Identifier } from "@/components/data/identifier";
import { FilterBar, ListView } from "@/components/data/list-view";
import { Money } from "@/components/data/money";
import { NotAvailable } from "@/components/data/not-available";
import { StatusBadge } from "@/components/data/status-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { useBusinessContext } from "@/hooks/use-business-context";
import { useListState } from "@/hooks/use-list-state";
import type { InvoiceSummary } from "@/lib/api/contract";
import { processingStatus } from "@/lib/status";
import { useInvoices } from "./queries";

export function InvoicesScreen() {
  const { businessId, withBusiness } = useBusinessContext();
  const { filters, setFilter, params, pager } = useListState({ reconciliation_status: "", date_from: "", date_to: "" });
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search.trim());
  const query = useInvoices({ business_id: businessId, limit: 25, cursor: pager.cursor, search: deferred || undefined, ...params });
  const href = (id: string) => withBusiness(`/invoices/${id}`);
  const filtered = Boolean(deferred || Object.keys(params).length);

  return (
    <>
      <PageHeader title="Invoices" description="Normalized invoices with payments, credits and reconciliation status." />
      <FilterBar>
        <div className="flex flex-col gap-1">
          <label htmlFor="invoice-search" className="text-caption font-medium text-ink-muted">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500" aria-hidden />
            <Input
              id="invoice-search"
              type="search"
              className="h-9 w-64 pl-9"
              placeholder="Invoice number or party"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                pager.reset();
              }}
            />
          </div>
        </div>
        <FilterSelect
          label="Review status"
          value={filters.reconciliation_status}
          onChange={(v) => setFilter("reconciliation_status", v)}
          options={[
            { value: "has_findings", label: "Needs review" },
            { value: "no_findings", label: "No open findings" },
          ]}
        />
        {(["date_from", "date_to"] as const).map((k) => (
          <div key={k} className="flex flex-col gap-1">
            <label htmlFor={`invoice-${k}`} className="text-caption font-medium text-ink-muted">
              {k === "date_from" ? "Invoice date from" : "Invoice date to"}
            </label>
            <Input id={`invoice-${k}`} type="date" className="h-9 w-40" value={filters[k]} onChange={(e) => setFilter(k, e.target.value)} />
          </div>
        ))}
      </FilterBar>
      <ListView
        caption="Invoices"
        noun="invoices"
        query={query}
        pager={pager}
        getRowId={(i) => i.invoice_id}
        columns={[
          {
            id: "number",
            header: "Invoice",
            cell: (i) => (
              <Link href={href(i.invoice_id)} className="font-medium text-ink hover:text-brand-700 hover:underline">
                {i.invoice_number ? <Identifier value={i.invoice_number} /> : "Unnumbered"}
              </Link>
            ),
          },
          ...((query.data?.data ?? []).some((i) => i.business_unit)
            ? [{ id: "unit", header: "Business", cell: (i: InvoiceSummary) => i.business_unit ?? <NotAvailable />, hideBelow: "md" as const }]
            : []),
          { id: "date", header: "Date", cell: (i) => <DateDisplay value={i.invoice_date} /> },
          { id: "party", header: "Customer", cell: (i) => i.customer_name ?? i.supplier_name ?? <NotAvailable />, hideBelow: "lg" },
          { id: "total", header: "Total", align: "right", cell: (i) => <Money amount={i.total_amount} currency={i.currency} mono /> },
          { id: "outstanding", header: "Outstanding", align: "right", cell: (i) => <Money amount={i.outstanding_amount} currency={i.currency} mono />, hideBelow: "xl" },
          { id: "recon", header: "Review status", cell: (i) => <StatusBadge view={processingStatus(i.reconciliation_status)} /> },
        ]}
        mobileCard={(i) => (
          <Link href={href(i.invoice_id)} className="flex items-start justify-between gap-4 px-4 py-3.5 hover:bg-surface-subtle/60">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{i.invoice_number ?? "Unnumbered"}</p>
              <p className="text-caption text-ink-muted">
                <DateDisplay value={i.invoice_date} />
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Money amount={i.total_amount} currency={i.currency} />
              <StatusBadge view={processingStatus(i.reconciliation_status)} />
            </div>
          </Link>
        )}
        empty={
          <EmptyState
            icon={ReceiptText}
            title={filtered ? "No invoices match these filters" : "No invoices yet"}
            description={filtered ? "Change or clear the filters." : "Invoices appear after uploaded documents are extracted."}
          />
        }
      />
    </>
  );
}
