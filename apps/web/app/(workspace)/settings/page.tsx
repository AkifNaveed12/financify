import type { Metadata } from "next";
import { SettingsScreen } from "@/features/system/settings-screen";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsScreen />;
}
