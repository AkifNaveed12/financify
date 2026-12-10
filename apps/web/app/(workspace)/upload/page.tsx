import type { Metadata } from "next";
import { UploadScreen } from "@/features/upload/upload-screen";

export const metadata: Metadata = { title: "Upload documents" };

export default function UploadPage() {
  return <UploadScreen />;
}
