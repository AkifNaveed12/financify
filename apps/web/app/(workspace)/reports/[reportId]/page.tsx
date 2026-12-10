import { ReportDetailScreen } from "@/features/reports/report-detail-screen";

export default async function ReportPage({ params }: PageProps<"/reports/[reportId]">) {
  const { reportId } = await params;
  return <ReportDetailScreen reportId={reportId} />;
}
