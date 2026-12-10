import { cn } from "@/lib/utils";
import { NotAvailable } from "./not-available";

/** Invoice numbers, rule IDs, model versions: IBM Plex Mono, truncated with full value in title. */
export function Identifier({ value, className }: { value: string | null | undefined; className?: string }) {
  if (!value) return <NotAvailable />;
  return (
    <span className={cn("identifier inline-block max-w-full truncate align-bottom", className)} title={value}>
      {value}
    </span>
  );
}
