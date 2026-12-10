import { describe, expect, it } from "vitest";
import { formatBytes } from "@/lib/format/bytes";
import { formatDate, formatTimestamp } from "@/lib/format/date";
import { formatMoney, moneyParts } from "@/lib/format/money";

describe("formatMoney", () => {
  it("formats decimal strings with currency and grouping", () => {
    expect(formatMoney("125450.00", "PKR")).toBe("PKR 125,450.00");
    expect(formatMoney("1240.5", "USD")).toBe("USD 1,240.50");
  });

  it("keeps a clear minus sign for negatives", () => {
    expect(formatMoney("-8200.00", "PKR")).toBe("PKR -8,200.00");
  });

  it("treats null and malformed input as missing, never zero", () => {
    expect(formatMoney(null, "PKR")).toBeNull();
    expect(formatMoney(undefined)).toBeNull();
    expect(formatMoney("", "PKR")).toBeNull();
    expect(formatMoney("12,000.00", "PKR")).toBeNull();
    expect(formatMoney("abc")).toBeNull();
  });

  it("shows a true zero as zero", () => {
    expect(formatMoney("0.00", "PKR")).toBe("PKR 0.00");
    expect(moneyParts("-0.00")?.negative).toBe(false);
  });

  it("does not lose precision on values beyond float range", () => {
    expect(formatMoney("90071992547409931.37", "PKR")).toBe("PKR 90,071,992,547,409,931.37");
  });

  it("preserves source precision beyond two decimals", () => {
    expect(formatMoney("10.1250")).toBe("10.1250");
  });
});

describe("formatDate", () => {
  it("formats date-only values without timezone shift", () => {
    expect(formatDate("2026-12-10")).toBe("10 Dec 2026");
    expect(formatDate("2026-01-01")).toBe("01 Jan 2026");
  });

  it("rejects missing and invalid dates", () => {
    expect(formatDate(null)).toBeNull();
    expect(formatDate("2026-02-30")).toBeNull();
    expect(formatDate("10/12/2026")).toBeNull();
  });
});

describe("formatTimestamp", () => {
  it("returns null for invalid input", () => {
    expect(formatTimestamp("not a date")).toBeNull();
    expect(formatTimestamp(null)).toBeNull();
  });

  it("formats a valid timestamp", () => {
    expect(formatTimestamp("2026-12-10T10:30:00Z")).toMatch(/Dec 2026/);
  });
});

describe("formatBytes", () => {
  it("uses decimal units", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(212_000)).toBe("212 kB");
    expect(formatBytes(25_000_000)).toBe("25.0 MB");
    expect(formatBytes(-1)).toBeNull();
  });
});
