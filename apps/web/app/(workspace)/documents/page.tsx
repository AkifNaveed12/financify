import type { Metadata } from "next";
import { PlannedScreen } from "@/components/feedback/planned-screen";

export const metadata: Metadata = { title: "Documents" };

export default function DocumentsPage() {
  return <PlannedScreen title="Documents" description="Every file received, with its extraction status." phase={2} endpoints={["GET /api/v1/documents"]} />;
}
