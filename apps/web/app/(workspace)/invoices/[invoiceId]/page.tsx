import { InvoiceDetailScreen } from "@/features/invoices/invoice-detail-screen";

export default async function InvoicePage({ params }: PageProps<"/invoices/[invoiceId]">) {
  const { invoiceId } = await params;
  return <InvoiceDetailScreen invoiceId={invoiceId} />;
}
