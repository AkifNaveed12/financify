import { PlannedScreen } from "@/components/feedback/planned-screen";

export default function ReportPage() {
  return <PlannedScreen title="Report" description="Summary, warnings and limitations for one report." phase={3} endpoints={["GET /api/v1/reports/{report_id}"]} />;
}
