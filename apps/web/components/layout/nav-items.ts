import { Building2, FileChartColumn, Files, LayoutDashboard, ReceiptText, ScanSearch, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

/** design.md §7.1, limited to capabilities the backend actually has (no team, notifications or search). */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Businesses", href: "/businesses", icon: Building2 },
      { label: "Documents", href: "/documents", icon: Files },
    ],
  },
  {
    label: "Financial review",
    items: [
      { label: "Invoices", href: "/invoices", icon: ReceiptText },
      { label: "Findings", href: "/findings", icon: ScanSearch },
      { label: "Reports", href: "/reports", icon: FileChartColumn },
    ],
  },
  { label: "Administration", items: [{ label: "Settings", href: "/settings", icon: Settings }] },
];
