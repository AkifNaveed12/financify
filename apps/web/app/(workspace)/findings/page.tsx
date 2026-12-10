import type { Metadata } from "next";
import { FindingsScreen } from "@/features/findings/findings-screen";

export const metadata: Metadata = { title: "Findings" };

export default function FindingsPage() {
  return <FindingsScreen />;
}
