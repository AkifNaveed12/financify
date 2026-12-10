"use client";

import { PanelLeftClose, PanelLeftOpen, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { useBusinessContext } from "@/hooks/use-business-context";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { NAV_GROUPS } from "./nav-items";

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Navigation list shared by the desktop sidebar and the mobile drawer. */
export function SidebarNav({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { withBusiness } = useBusinessContext();

  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {collapsed ? (
            <div className="mx-3 mb-2 border-t border-line" aria-hidden />
          ) : (
            <p className="mb-1 px-3 text-overline font-semibold uppercase tracking-wide text-ink-muted">{group.label}</p>
          )}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={withBusiness(item.href)}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-control px-3 text-body font-medium transition-colors duration-100",
                      collapsed && "justify-center px-0",
                      active ? "bg-brand-50 text-brand-700" : "text-neutral-700 hover:bg-surface-subtle hover:text-ink",
                    )}
                  >
                    <Icon className={cn("size-[18px] shrink-0", active ? "text-brand-700" : "text-neutral-500")} aria-hidden />
                    {collapsed ? null : <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function UploadAction({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { withBusiness } = useBusinessContext();
  return (
    <Link
      href={withBusiness("/upload")}
      onClick={onNavigate}
      aria-label={collapsed ? "Upload documents" : undefined}
      title={collapsed ? "Upload documents" : undefined}
      className={cn(buttonVariants({ variant: "primary", size: collapsed ? "icon" : "md" }), "w-full", collapsed && "mx-auto w-9")}
    >
      <Upload aria-hidden />
      {collapsed ? null : "Upload documents"}
    </Link>
  );
}

/** Desktop sidebar: 248px expanded, 72px collapsed (design.md §7.2). Hidden below md. */
export function AppSidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface-card transition-[width] duration-200 ease-out md:flex",
        collapsed ? "w-[72px]" : "w-[248px]",
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-line", collapsed ? "justify-center" : "px-5")}>
        <BrandMark compact={collapsed} />
      </div>
      <div className={cn("flex-1 overflow-y-auto py-5", collapsed ? "px-2" : "px-3")}>
        <SidebarNav collapsed={collapsed} />
      </div>
      <div className={cn("flex flex-col gap-2 border-t border-line py-4", collapsed ? "px-2" : "px-3")}>
        <UploadAction collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "flex h-9 items-center gap-3 rounded-control px-3 text-label font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
          {collapsed ? null : "Collapse"}
        </button>
      </div>
    </aside>
  );
}
