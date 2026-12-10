import { PlannedScreen } from "@/components/feedback/planned-screen";

export default function FindingPage() {
  return <PlannedScreen title="Finding" description="Evidence, calculation and review history for one finding." phase={3} endpoints={["GET /api/v1/findings/{finding_id}", "POST /api/v1/findings/{finding_id}/review"]} />;
}
