"use client";

import { Files } from "lucide-react";
import Link from "next/link";
import { TimestampDisplay } from "@/components/data/date-display";
import { FilterSelect } from "@/components/data/filter-select";
import { FilterBar, ListView } from "@/components/data/list-view";
import { StatusBadge } from "@/components/data/status-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { useBusinessContext } from "@/hooks/use-business-context";
import { useListState } from "@/hooks/use-list-state";
import type { DocumentType } from "@/lib/api/contract";
import { formatBytes } from "@/lib/format/bytes";
import { documentTypeLabel, processingStatus } from "@/lib/status";
import { useDocuments } from "./queries";

export function DocumentsScreen() {
  const { businessId, withBusiness } = useBusinessContext();
  const { filters, setFilter, params, pager } = useListState({ document_type: "" });
  const query = useDocuments({
    business_id: businessId,
    limit: 25,
    cursor: pager.cursor,
    document_type: params.document_type as DocumentType | undefined,
  });
  const href = (id: string) => withBusiness(`/documents/${id}`);

  return (
    <>
      <PageHeader
        title="Documents"
        description="Every file received, with how far extraction got."
        actions={
          <Link href={withBusiness("/upload")} className={buttonVariants({ variant: "primary" })}>
            Upload documents
          </Link>
        }
      />
      <FilterBar>
        <FilterSelect
          label="Document type"
          value={filters.document_type}
          onChange={(v) => setFilter("document_type", v)}
          options={[
            { value: "invoice", label: "Invoice" },
            { value: "credit_note", label: "Credit note" },
            { value: "spreadsheet", label: "Spreadsheet" },
            { value: "unknown", label: "Unclassified" },
          ]}
        />
      </FilterBar>
      <ListView
        caption="Documents"
        noun="documents"
        query={query}
        pager={pager}
        getRowId={(d) => d.document_id}
        columns={[
          {
            id: "name",
            header: "File",
            cell: (d) => (
              <Link href={href(d.document_id)} className="block max-w-80 truncate font-medium text-ink hover:text-brand-700 hover:underline" title={d.original_filename}>
                {d.original_filename}
              </Link>
            ),
          },
          { id: "type", header: "Type", cell: (d) => documentTypeLabel(d.document_type) },
          { id: "status", header: "Extraction", cell: (d) => <StatusBadge view={processingStatus(d.extraction_status)} /> },
          {
            id: "warnings",
            header: "Warnings",
            align: "right",
            cell: (d) => (d.extraction_warnings?.length ? <span className="text-warning-800">{d.extraction_warnings.length}</span> : <span className="text-ink-muted">0</span>),
            hideBelow: "lg",
          },
          { id: "size", header: "Size", align: "right", cell: (d) => formatBytes(d.size_bytes), hideBelow: "xl" },
          { id: "created", header: "Received", cell: (d) => <TimestampDisplay value={d.created_at} />, hideBelow: "lg" },
        ]}
        mobileCard={(d) => (
          <Link href={href(d.document_id)} className="flex flex-col gap-2 px-4 py-3.5 hover:bg-surface-subtle/60">
            <span className="truncate font-medium text-ink">{d.original_filename}</span>
            <span className="flex items-center gap-2 text-caption text-ink-muted">
              {documentTypeLabel(d.document_type)} <StatusBadge view={processingStatus(d.extraction_status)} />
            </span>
          </Link>
        )}
        empty={
          <EmptyState
            icon={Files}
            title={filters.document_type ? "No documents of this type" : "No documents uploaded"}
            description={filters.document_type ? "Clear the filter to see every document." : "Uploaded invoices, payment records and credit notes appear here."}
          />
        }
      />
    </>
  );
}
