import { FindingDetailScreen } from "@/features/findings/finding-detail-screen";

export default async function FindingPage({ params }: PageProps<"/findings/[findingId]">) {
  const { findingId } = await params;
  return <FindingDetailScreen findingId={findingId} />;
}
