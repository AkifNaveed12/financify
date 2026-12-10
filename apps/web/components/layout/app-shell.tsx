"use client";

import { useEffect, useState } from "react";
import { ApiStatus } from "./api-status";
import { AppSidebar } from "./app-sidebar";
import { BusinessSwitcher } from "./business-switcher";
import { MobileNav } from "./mobile-nav";
import { UserMenu } from "./user-menu";

const COLLAPSE_KEY = "financeify.sidebar.collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // Restoring a persisted UI preference after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-brand-600 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <AppSidebar collapsed={collapsed} onToggle={toggle} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface-card/95 px-4 backdrop-blur-sm md:px-6">
          <MobileNav />
          <div className="min-w-0 flex-1">
            <BusinessSwitcher />
          </div>
          <ApiStatus />
          <UserMenu />
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 outline-none md:px-6 md:py-8 xl:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
