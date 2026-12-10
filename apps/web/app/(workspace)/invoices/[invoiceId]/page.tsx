import { PlannedScreen } from "@/components/feedback/planned-screen";

export default function InvoicePage() {
  return <PlannedScreen title="Invoice" description="Line items, payments and credit notes for one invoice." phase={2} endpoints={["GET /api/v1/invoices/{invoice_id}"]} />;
}
