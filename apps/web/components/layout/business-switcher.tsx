"use client";

import { Building2, ChevronsUpDown } from "lucide-react";
import { useId } from "react";
import { useBusinesses } from "@/features/businesses/queries";
import { useBusinessContext } from "@/hooks/use-business-context";

/**
 * Business context selector (design.md §7.4). A native select keeps keyboard and screen
 * reader behaviour correct; it lists the first page of businesses from the API.
 */
export function BusinessSwitcher() {
  const id = useId();
  const { businessId, setBusinessId } = useBusinessContext();
  const { data, isPending, isError } = useBusinesses({ limit: 100 });
  const businesses = data?.data ?? [];
  const selectedMissing = businessId && !businesses.some((b) => b.business_id === businessId);

  return (
    <div className="relative flex min-w-0 items-center">
      <label htmlFor={id} className="sr-only">
        Business
      </label>
      <Building2 className="pointer-events-none absolute left-3 size-4 text-neutral-500" aria-hidden />
      <select
        id={id}
        value={businessId ?? ""}
        onChange={(e) => setBusinessId(e.target.value || undefined)}
        disabled={isPending && !data}
        className="h-9 w-full min-w-0 max-w-64 appearance-none truncate rounded-control border border-line-strong bg-surface-card py-0 pl-9 pr-8 text-label font-medium text-ink hover:border-neutral-400 disabled:text-ink-disabled"
      >
        <option value="">{isPending ? "Loading businesses…" : isError ? "Businesses unavailable" : "All businesses"}</option>
        {selectedMissing ? <option value={businessId}>Selected business</option> : null}
        {businesses.map((b) => (
          <option key={b.business_id} value={b.business_id}>
            {b.name}
          </option>
        ))}
      </select>
      <ChevronsUpDown className="pointer-events-none absolute right-2.5 size-3.5 text-neutral-500" aria-hidden />
    </div>
  );
}
