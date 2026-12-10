"use client";

import Link from "next/link";
import { DefinitionList } from "@/components/data/definition-list";
import { TimestampDisplay } from "@/components/data/date-display";
import { Identifier } from "@/components/data/identifier";
import { NotAvailable } from "@/components/data/not-available";
import { StatusBadge } from "@/components/data/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { DetailFrame } from "@/components/layout/detail-frame";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBusinessContext } from "@/hooks/use-business-context";
import { formatBytes } from "@/lib/format/bytes";
import { documentTypeLabel, processingStatus } from "@/lib/status";
import { useDocument } from "./queries";

const source = (f: { source_page?: number | null; source_sheet?: string | null; source_row?: number | null }) => {
  const parts = [f.source_page != null && `Page ${f.source_page}`, f.source_sheet && `Sheet ${f.source_sheet}`, f.source_row != null && `Row ${f.source_row}`].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
};

export function DocumentDetailScreen({ documentId }: { documentId: string }) {
  const query = useDocument(documentId);
  const { withBusiness } = useBusinessContext();
  const base = [{ label: "Documents", href: withBusiness("/documents") }];

  return (
    <DetailFrame crumbs={[...base, { label: "Document" }]} query={query}>
      {(d) => (
        <>
          <PageHeader
            breadcrumbs={<Breadcrumbs items={[...base, { label: d.original_filename }]} />}
            title={<span className="break-all">{d.original_filename}</span>}
            meta={
              <>
                <StatusBadge view={processingStatus(d.extraction_status)} />
                <span className="text-caption text-ink-muted">{documentTypeLabel(d.document_type)}</span>
              </>
            }
            actions={
              d.invoice_id ? (
                <Link href={withBusiness(`/invoices/${d.invoice_id}`)} className={buttonVariants({ variant: "primary" })}>
                  Open invoice
                </Link>
              ) : undefined
            }
          />
          <div className="flex flex-col gap-6">
            {d.extraction_warnings.length ? (
              <InlineAlert tone="warning" title="Extraction warnings">
                <ul>
                  {d.extraction_warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </InlineAlert>
            ) : null}
            <Section title="File details">
              <DefinitionList
                columns={3}
                items={[
                  { label: "Type", value: documentTypeLabel(d.document_type) },
                  { label: "Classification reason", value: d.classification_reason ?? null },
                  { label: "Format", value: <Identifier value={d.mime_type} /> },
                  { label: "Size", value: formatBytes(d.size_bytes) },
                  { label: "Pages", value: d.page_count },
                  { label: "Received", value: <TimestampDisplay value={d.created_at} /> },
                  { label: "Document ID", value: <Identifier value={d.document_id} className="text-caption" /> },
                  { label: "Upload ID", value: <Identifier value={d.upload_id} className="text-caption" /> },
                ]}
              />
            </Section>
            <Section title="Extracted fields" description="Raw value as read from the file, and the normalized value used in checks" bodyClassName="p-0">
              {d.extracted_fields?.length ? (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Field</TableHead>
                      <TableHead>Raw value</TableHead>
                      <TableHead>Normalized</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Validation</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.extracted_fields.map((f) => (
                      <TableRow key={`${f.field_name}-${f.source_page}-${f.source_row}`}>
                        <TableCell className="font-medium">{f.field_name.replace(/_/g, " ")}</TableCell>
                        <TableCell className="font-mono">{f.raw_value ?? <NotAvailable />}</TableCell>
                        <TableCell className="font-mono">{f.normalized_value ?? <NotAvailable />}</TableCell>
                        <TableCell className="text-ink-muted">{source(f) ?? <NotAvailable />}</TableCell>
                        <TableCell>
                          <StatusBadge view={processingStatus(f.validation_status)} icon={false} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="px-5 py-6 text-body text-ink-muted">No extracted fields were returned for this document.</p>
              )}
            </Section>
          </div>
        </>
      )}
    </DetailFrame>
  );
}
