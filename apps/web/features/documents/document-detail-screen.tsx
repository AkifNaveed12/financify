"use client";

import Link from "next/link";
import { DefinitionList } from "@/components/data/definition-list";
import { TimestampDisplay } from "@/components/data/date-display";
import { Identifier } from "@/components/data/identifier";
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
                  { label: "Format", value: <Identifier value={d.mime_type} /> },
                  { label: "Size", value: formatBytes(d.size_bytes) },
                  { label: "Pages", value: d.page_count },
                  { label: "Received", value: <TimestampDisplay value={d.created_at} /> },
                  { label: "Document ID", value: <Identifier value={d.document_id} className="text-caption" /> },
                  { label: "Upload ID", value: <Identifier value={d.upload_id} className="text-caption" /> },
                ]}
              />
            </Section>
            {d.credit_note_ids?.length ? (
              <Section title="Credit notes in this document" bodyClassName="p-0">
                <ul className="divide-y divide-line">
                  {d.credit_note_ids.map((id) => (
                    <li key={id} className="px-5 py-3">
                      <Identifier value={id} className="text-caption" />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
          </div>
        </>
      )}
    </DetailFrame>
  );
}
