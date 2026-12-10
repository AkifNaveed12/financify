import { BusinessDetailScreen } from "@/features/businesses/business-detail-screen";

export default async function BusinessDetailPage({ params }: PageProps<"/businesses/[businessId]">) {
  const { businessId } = await params;
  return <BusinessDetailScreen businessId={businessId} />;
}
