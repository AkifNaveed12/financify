/**
 * Display formatting for API money values.
 *
 * The API sends money as decimal strings ("116000.00"). Values are formatted
 * from the string itself; Intl.NumberFormat accepts numeric strings and keeps
 * their exact decimal value, so no binary float ever touches the amount.
 * This module never does arithmetic.
 */

const DECIMAL = /^-?\d+(\.\d+)?$/;

export type MoneyParts = {
  /** Formatted absolute value with grouping, e.g. "125,450.00" */
  value: string;
  negative: boolean;
  currency: string | null;
};

/** Number of fraction digits present in the source string, minimum 2. */
function fractionDigits(amount: string): number {
  const dot = amount.indexOf(".");
  return dot === -1 ? 2 : Math.max(2, amount.length - dot - 1);
}

export function isDecimalString(value: unknown): value is string {
  return typeof value === "string" && DECIMAL.test(value.trim());
}

/**
 * Returns null when the amount is missing or not a decimal string.
 * Missing is never converted to zero.
 */
export function moneyParts(amount: string | null | undefined, currency?: string | null): MoneyParts | null {
  if (amount == null || !isDecimalString(amount)) return null;
  const trimmed = amount.trim();
  const negative = trimmed.startsWith("-") && !/^-0+(\.0+)?$/.test(trimmed);
  const absolute = trimmed.replace(/^-/, "");
  const digits = fractionDigits(absolute);
  const formatter = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: true,
  });
  // Intl.NumberFormat.format accepts a decimal string (Intl.NumberFormat v3) and preserves it exactly.
  const value = formatter.format(absolute as unknown as number);
  return { value, negative, currency: currency ?? null };
}

/** "PKR 125,450.00", "PKR -8,200.00", or null when unavailable. */
export function formatMoney(amount: string | null | undefined, currency?: string | null): string | null {
  const parts = moneyParts(amount, currency);
  if (!parts) return null;
  const sign = parts.negative ? "-" : "";
  return parts.currency ? `${parts.currency} ${sign}${parts.value}` : `${sign}${parts.value}`;
}
