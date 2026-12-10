/**
 * Date display helpers.
 *
 * Date-only fields (YYYY-MM-DD) are accounting dates and must not shift with the
 * viewer's timezone, so they are formatted from their parts in UTC.
 * Timestamps (ISO 8601 UTC) are shown in the viewer's local time.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const timestampFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "10 Dec 2026" for "2026-12-10"; null for missing or malformed input. */
export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = DATE_ONLY.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.getUTCMonth() !== Number(m) - 1) return null;
  return dateFormatter.format(date);
}

/** "10 Dec 2026, 15:30" in local time; null for missing or malformed input. */
export function formatTimestamp(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return timestampFormatter.format(date);
}
