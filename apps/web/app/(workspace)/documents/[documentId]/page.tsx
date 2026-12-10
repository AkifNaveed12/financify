import { PlannedScreen } from "@/components/feedback/planned-screen";

export default function DocumentPage() {
  return <PlannedScreen title="Document" description="Extracted fields and their source locations." phase={2} endpoints={["GET /api/v1/documents/{document_id}"]} />;
}
