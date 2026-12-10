import type { Metadata } from "next";
import { SampleReport } from "@/features/landing/sample-report";

export const metadata: Metadata = {
  title: "Sample report",
  description: "The real Financeify review of a synthetic workbook: every check, every flagged row, and what could not be checked.",
};

export default function SampleReportPage() {
  return <SampleReport />;
}
