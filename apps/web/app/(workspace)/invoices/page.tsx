import type { Metadata } from "next";
import { PlannedScreen } from "@/components/feedback/planned-screen";

export const metadata: Metadata = { title: "Invoices" };

export default function InvoicesPage() {
  return <PlannedScreen title="Invoices" description="Normalized invoices with their reconciliation status." phase={2} endpoints={["GET /api/v1/invoices"]} />;
}
