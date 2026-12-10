import { DocumentDetailScreen } from "@/features/documents/document-detail-screen";

export default async function DocumentPage({ params }: PageProps<"/documents/[documentId]">) {
  const { documentId } = await params;
  return <DocumentDetailScreen documentId={documentId} />;
}
