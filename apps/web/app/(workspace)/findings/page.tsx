import type { Metadata } from "next";
import { PlannedScreen } from "@/components/feedback/planned-screen";

export const metadata: Metadata = { title: "Findings" };

export default function FindingsPage() {
  return <PlannedScreen title="Findings" description="Rule, reconciliation, anomaly and regulatory findings to review." phase={3} endpoints={["GET /api/v1/findings"]} />;
}
