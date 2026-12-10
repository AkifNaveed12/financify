import { moneyParts } from "@/lib/format/money";
import { cn } from "@/lib/utils";
import { NotAvailable } from "./not-available";

type MoneyProps = {
  amount: string | null | undefined;
  currency?: string | null;
  /** Hide the currency code when the column header already states it. */
  hideCurrency?: boolean;
  /** Use IBM Plex Mono for dense tables (design.md §4.5 rule 9). */
  mono?: boolean;
  className?: string;
};

/** Displays a backend decimal string exactly. Missing values render as "—", never 0. */
export function Money({ amount, currency, hideCurrency, mono, className }: MoneyProps) {
  const parts = moneyParts(amount, currency);
  if (!parts) return <NotAvailable />;
  return (
    <span className={cn("amount", mono && "font-mono", className)}>
      {!hideCurrency && parts.currency ? <span className="mr-1 text-ink-muted">{parts.currency}</span> : null}
      {parts.negative ? "-" : ""}
      {parts.value}
    </span>
  );
}
