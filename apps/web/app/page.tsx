import type { Metadata } from "next";
import { LandingPage } from "@/features/landing/landing-page";

export const metadata: Metadata = {
  title: { absolute: "Financeify: invoice and sales-ledger review for accountants" },
  description:
    "Upload a client's invoices and sales workbook. Financeify checks every line and writes a review that names the sheet, the row and the amount.",
};

export default function Home() {
  return <LandingPage />;
}
