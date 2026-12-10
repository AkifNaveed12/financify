import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-control border border-line-strong bg-surface-card px-3 text-body text-ink transition-colors duration-100 placeholder:text-ink-muted hover:border-neutral-400 focus-visible:border-brand-600 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-600/30 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-disabled read-only:bg-surface-subtle aria-invalid:border-danger-700",
        className,
      )}
      {...props}
    />
  );
}
