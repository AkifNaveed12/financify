"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api/endpoints";
import { cn } from "@/lib/utils";

/** Small, truthful API reachability indicator in the top bar; links to Settings for detail. */
export function ApiStatus() {
  const { isPending, isError } = useQuery({
    queryKey: ["system", "health"],
    queryFn: ({ signal }) => api.health(signal),
    refetchInterval: 60_000,
    retry: false,
  });
  const state = isPending ? "checking" : isError ? "offline" : "online";
  const label = { checking: "Checking API", offline: "API unreachable", online: "API connected" }[state];

  return (
    <Link
      href="/settings"
      className="hidden items-center gap-2 rounded-control px-2 py-1 text-caption font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink lg:flex"
      aria-label={`${label}. Open settings`}
    >
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          state === "online" && "bg-success-700",
          state === "offline" && "bg-danger-700",
          state === "checking" && "bg-neutral-400",
        )}
      />
      {label}
    </Link>
  );
}
