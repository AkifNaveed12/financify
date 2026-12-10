"use client";

import Link from "next/link";
import { DateDisplay } from "@/components/data/date-display";
import { DefinitionList } from "@/components/data/definition-list";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useBusinessContext } from "@/hooks/use-business-context";
import { processingStatus } from "@/lib/status";
import { useInvoice } from "./queries";

export function InvoiceDetailScreen({ invoiceId }: { invoiceId: string }) {
  const query = useInvoice(invoiceId);
  const { withBusiness } = useBusinessContext();
  const base = [{ label: "Invoices", href: withBusiness("/invoices") }];

  return (
    <DetailFrame crumbs={[...base, { label: "Invoice" }]} query={query}>
      {(inv) => {
        const m = (v: string | null | undefined) => <Money amount={v} currency={inv.currency} />;
        return (
          <>
            <PageHeader
              breadcrumbs={<Breadcrumbs items={[...base, { label: inv.invoice_number ?? "Unnumbered invoice" }]} />}
              title={inv.invoice_number ? <span className="identifier">{inv.invoice_number}</span> : "Unnumbered invoice"}
              meta={<StatusBadge view={processingStatus(inv.reconciliation_status)} />}
              actions={
                <>
                  <Link href={withBusiness(`/findings?document_id=${inv.document_id}`)} className={buttonVariants({ variant: "secondary" })}>
                    View findings
                  </Link>
                  <Link href={withBusiness(`/documents/${inv.document_id}`)} className={buttonVariants({ variant: "secondary" })}>
                    Source document
                  </Link>
                </>
              }
            />
            <div className="flex flex-col gap-6">
              {inv.extraction_warnings?.length ? (
                <InlineAlert tone="warning" title="Extraction warnings">
                  <ul>
                    {inv.extraction_warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </InlineAlert>
              ) : null}
              <div className="grid gap-6 xl:grid-cols-3">
                <Section title="Invoice" className="xl:col-span-2">
                  <DefinitionList
                    items={[
                      { label: "Invoice date", value: <DateDisplay value={inv.invoice_date} /> },
                      ...(inv.business_unit ? [{ label: "Business", value: <span className="identifier">{inv.business_unit}</span> }] : []),
                      {
                        label: "Source",
                        value:
                          inv.source_sheet || inv.source_row != null
                            ? [inv.source_sheet && inv.source_sheet !== "csv" && `Sheet '${inv.source_sheet}'`, inv.source_row != null && `row ${inv.source_row}`]
                                .filter(Boolean)
                                .join(", ")
                            : null,
                      },
                      { label: "Supplier", value: inv.supplier_name },
                      { label: "Customer", value: inv.customer_name },
                      { label: "Currency", value: <span className="identifier">{inv.currency}</span> },
                      { label: "Credit reference", value: processingStatus(inv.credit_reference_status)?.label ?? null },
                    ]}
                  />
                </Section>
                <Section title="Amounts" description="As stated on the document and from matched records">
                  <dl className="flex flex-col divide-y divide-line">
                    {[
                      ["Subtotal", inv.subtotal],
                      ["Tax", inv.tax_amount],
                      ["Total", inv.total_amount],
                      ["Paid", inv.amount_paid],
                      ["Credit applied", inv.credit_applied],
                      ["Outstanding", inv.outstanding_amount],
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                        <dt className="text-label text-ink-muted">{label}</dt>
                        <dd className={label === "Total" || label === "Outstanding" ? "font-semibold text-ink" : "text-ink"}>{m(value)}</dd>
                      </div>
                    ))}
                  </dl>
                </Section>
              </div>
              <Section title="Line items" bodyClassName="p-0">
                {inv.line_items?.length ? (
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead className="text-right">Unit price</TableHead>
                        <TableHead className="text-right">Tax</TableHead>
                        <TableHead className="text-right">Line total</TableHead>
                        <TableHead className="text-right">Page</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inv.line_items.map((l) => (
                        <TableRow key={l.line_item_id}>
                          <TableCell className="max-w-80">{l.description ?? <NotAvailable />}</TableCell>
                          <TableCell className="text-right font-mono">{l.quantity ?? <NotAvailable />}</TableCell>
                          <TableCell className="text-right">
                            <Money amount={l.unit_price} hideCurrency mono />
                          </TableCell>
                          <TableCell className="text-right">
                            <Money amount={l.tax_amount} hideCurrency mono />
                          </TableCell>
                          <TableCell className="text-right">
                            <Money amount={l.line_total} hideCurrency mono />
                          </TableCell>
                          <TableCell className="text-right text-ink-muted">{l.source_page ?? <NotAvailable />}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="px-5 py-6 text-body text-ink-muted">No line items were extracted.</p>
                )}
              </Section>
              <div className="grid gap-6 lg:grid-cols-2">
                <Section title="Payment references" description="Amount paid in total is shown under Amounts" bodyClassName="p-0">
                  {inv.payment_references?.length ? (
                    <ul className="divide-y divide-line">
                      {inv.payment_references.map((ref) => (
                        <li key={ref} className="px-5 py-3">
                          <Identifier value={ref} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-5 py-6 text-body text-ink-muted">No payments matched to this invoice.</p>
                  )}
                </Section>
                <Section title="Credit notes" bodyClassName="p-0">
                  {inv.credit_notes?.length ? (
                    <ul className="divide-y divide-line">
                      {inv.credit_notes.map((c) => (
                        <li key={c.credit_note_id} className="flex items-center justify-between gap-4 px-5 py-3">
                          <div className="min-w-0">
                            <Link href={withBusiness(`/documents/${c.document_id}`)} className="hover:underline">
                              <Identifier value={c.credit_note_number ?? "Unnumbered credit note"} />
                            </Link>
                            <p className="flex items-center gap-2 text-caption text-ink-muted">
                              <DateDisplay value={c.issue_date} />
                              <StatusBadge view={processingStatus(c.linkage_status)} icon={false} />
                            </p>
                          </div>
                          <Money amount={c.total_amount} currency={c.currency} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-5 py-6 text-body text-ink-muted">No credit notes reference this invoice.</p>
                  )}
                </Section>
              </div>
            </div>
          </>
        );
      }}
    </DetailFrame>
  );
}
