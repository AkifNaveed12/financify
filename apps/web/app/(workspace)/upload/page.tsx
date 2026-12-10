import type { Metadata } from "next";
import { PlannedScreen } from "@/components/feedback/planned-screen";

export const metadata: Metadata = { title: "Upload documents" };

export default function UploaddocumentsPage() {
  return <PlannedScreen title="Upload documents" description="Send invoices, payment records and credit notes for review." phase={2} endpoints={["POST /api/v1/uploads", "GET /api/v1/jobs/{job_id}"]} />;
}
