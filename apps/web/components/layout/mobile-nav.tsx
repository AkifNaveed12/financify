"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { SidebarNav, UploadAction } from "./app-sidebar";
import { BrandMark } from "./brand-mark";

/** Mobile navigation drawer on the native <dialog>: focus trap, Escape and inert background for free. */
export function MobileNav() {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const close = () => ref.current?.close();

  useEffect(() => {
    ref.current?.close();
  }, [pathname]);

  return (
    <>
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={() => ref.current?.showModal()}>
        <Menu aria-hidden />
      </Button>
      <dialog
        ref={ref}
        aria-label="Navigation"
        onClick={(e) => e.target === ref.current && close()}
        className="m-0 h-dvh max-h-none w-[min(300px,85vw)] max-w-none border-r border-line bg-surface-card p-0 backdrop:bg-neutral-950/30"
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <BrandMark />
          <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={close}>
            <X aria-hidden />
          </Button>
        </div>
        <div className="flex flex-col gap-6 p-3">
          <UploadAction onNavigate={close} />
          <SidebarNav onNavigate={close} />
        </div>
      </dialog>
    </>
  );
}
