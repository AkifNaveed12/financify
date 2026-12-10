import type { LucideIcon } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
};

/** A genuinely empty result (design.md §9.8). Never used for failures. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {Icon ? (
        <div className="mb-4 flex size-10 items-center justify-center rounded-card border border-line bg-surface-card text-neutral-600">
          <Icon className="size-5" aria-hidden />
        </div>
      ) : null}
      <p className="text-h4 font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-md text-body text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
