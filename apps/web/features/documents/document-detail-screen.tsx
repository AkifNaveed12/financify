"use client";

import Link from "next/link";
import { DefinitionList } from "@/components/data/definition-list";
import { TimestampDisplay } from "@/components/data/date-display";
import { Identifier } from "@/components/data/identifier";
import { Money } from "@/components/data/money";
import { NotAvailable } from "@/components/data/not-available";
import { StatusBadge } from "@/components/data/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { DetailFrame } from "@/components/layout/detail-frame";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { buttonVariants } from "@/components/ui/button";
import { DownloadSource } from "./download-source";
import { useBusinessContext } from "@/hooks/use-business-context";
import { formatBytes } from "@/lib/format/bytes";
import { documentTypeLabel, processingStatus } from "@/lib/status";
import { useDocument } from "./queries";

const FORMAT: Record<string, string> = { pdf: "PDF", xlsx: "Excel workbook", csv: "CSV file", zip: "ZIP archive" };
const SHEET_ROLE: Record<string, string> = {
  invoices: "Invoices and credit notes",
  invoice_lines: "Invoice line items",
  input_tax: "Input tax by period",
  notes: "Notes (not analysed)",
  ignored: "Not recognised",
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
              <>
                {d.source_available ? <DownloadSource documentId={d.document_id} /> : null}
                {d.invoice_id ? (
                  <Link href={withBusiness(`/invoices/${d.invoice_id}`)} className={buttonVariants({ variant: "primary" })}>
                    Open invoice
                  </Link>
                ) : null}
              </>
            }
          />
          <div className="flex flex-col gap-6">
            {d.extraction_warnings?.length ? (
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
                  { label: "Format", value: FORMAT[d.original_filename.split(".").pop()?.toLowerCase() ?? ""] ?? d.mime_type },
                  { label: "Size", value: formatBytes(d.size_bytes) },
                  { label: "Pages", value: d.page_count },
                  { label: "Received", value: <TimestampDisplay value={d.created_at} /> },
                  { label: "Document ID", value: <Identifier value={d.document_id} className="text-caption" /> },
                  { label: "Upload ID", value: <Identifier value={d.upload_id} className="text-caption" /> },
                ]}
              />
            </Section>
            {d.sheets?.length ? (
              <Section title="Sheets read" description="How each sheet in the workbook was used" bodyClassName="p-0">
                <ul className="divide-y divide-line">
                  {d.sheets.map((sh) => (
                    <li key={sh.sheet} className="flex items-center justify-between gap-4 px-5 py-3">
                      <span className="text-body text-ink">{sh.sheet}</span>
                      <span className="text-caption text-ink-secondary">
                        {SHEET_ROLE[sh.role] ?? sh.role} · {sh.rows.toLocaleString("en-US")} rows
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {d.records?.length ? (
              <Section
                title="Records in this document"
                description={`${d.records.length} found; those with an open finding are marked`}
                bodyClassName="p-0"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-body">
                    <thead className="border-b border-line text-caption text-ink-muted">
                      <tr>
                        <th scope="col" className="px-5 py-2 font-medium">Document</th>
                        <th scope="col" className="px-3 py-2 font-medium">Business</th>
                        <th scope="col" className="px-3 py-2 font-medium">Source</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Total</th>
                        <th scope="col" className="px-5 py-2 font-medium">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.records.map((r) => (
                        <tr key={r.record_id}>
                          <td className="px-5 py-2.5">
                            {r.kind === "invoice" ? (
                              <Link href={withBusiness(`/invoices/${r.record_id}`)} className="font-medium text-ink hover:text-brand-700 hover:underline">
                                <Identifier value={r.number ?? "Unnumbered"} />
                              </Link>
                            ) : (
                              <span className="text-ink">
                                <Identifier value={r.number ?? "Unnumbered"} /> <span className="text-caption text-ink-muted">credit note</span>
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-ink-secondary">{r.business_unit ?? <NotAvailable />}</td>
                          <td className="px-3 py-2.5 text-caption text-ink-secondary">
                            {[r.source_sheet && r.source_sheet !== "csv" && r.source_sheet, r.source_row != null && `row ${r.source_row}`]
                              .filter(Boolean)
                              .join(", ") || <NotAvailable />}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Money amount={r.total_amount} currency={r.currency} mono />
                          </td>
                          <td className="px-5 py-2.5">
                            {r.has_open_findings ? (
                              <StatusBadge view={{ label: "Needs review", tone: "warning" }} />
                            ) : (
                              <span className="text-caption text-ink-muted">No open findings</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            ) : null}
          </div>
        </>
      )}
    </DetailFrame>
  );
}
