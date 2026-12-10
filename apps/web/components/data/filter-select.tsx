"use client";

import { ChevronDown } from "lucide-react";
import { useId } from "react";

export type Option = { value: string; label: string };

/** Compact labelled filter built on the native select for reliable keyboard and screen reader use. */
export function FilterSelect({ label, value, onChange, options, allLabel = "All" }: { label: string; value: string; onChange: (v: string) => void; options: Option[]; allLabel?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-caption font-medium text-ink-muted">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-full min-w-40 appearance-none rounded-control border border-line-strong bg-surface-card pl-3 pr-8 text-label text-ink hover:border-neutral-400"
        >
          <option value="">{allLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-neutral-500" aria-hidden />
      </div>
    </div>
  );
}
