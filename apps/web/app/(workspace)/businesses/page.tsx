import type { Metadata } from "next";
import { BusinessesScreen } from "@/features/businesses/businesses-screen";

export const metadata: Metadata = { title: "Businesses" };

export default function BusinessesPage() {
  return <BusinessesScreen />;
}
