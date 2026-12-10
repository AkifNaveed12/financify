import type { Metadata } from "next";
import { PlannedScreen } from "@/components/feedback/planned-screen";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return <PlannedScreen title="Reports" description="Analysis reports generated from uploads." phase={3} endpoints={["GET /api/v1/reports"]} />;
}
