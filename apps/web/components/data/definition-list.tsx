import * as React from "react";
import { cn } from "@/lib/utils";
import { NotAvailable } from "./not-available";

export type DefinitionItem = { label: string; value: React.ReactNode };

/** Label/value metadata grid used on every detail page. Null values render as "—". */
export function DefinitionList({ items, columns = 2, className }: { items: DefinitionItem[]; columns?: 1 | 2 | 3; className?: string }) {
  return (
    <dl
      className={cn(
        "grid gap-x-8 gap-y-4",
        columns === 2 && "sm:grid-cols-2",
        columns === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-label font-medium text-ink-muted">{item.label}</dt>
          <dd className="mt-1 break-words text-body text-ink">{item.value ?? <NotAvailable />}</dd>
        </div>
      ))}
    </dl>
  );
}
