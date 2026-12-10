/**
 * Rows copied verbatim from the synthetic demo workbook
 * (apps/api/tests/fixtures/synthetic-invoice-demo.xlsx), with the results Financeify
 * produced for them. Fictional businesses; amounts in PKR.
 */
export type NoteTone = "caught" | "confirmed";
export type LedgerRow = {
  row: number;
  cells: string[];
  note?: { tone: NoteTone; title: string; body: string; check: string };
};

export const SALES_COLUMNS = [
  "Business",
  "Document",
  "Issued",
  "Net",
  "Tax",
  "Total",
];
export const SALES_NUMERIC = [false, false, false, true, true, true];

export const SALES_ROWS: LedgerRow[] = [
  {
    row: 21,
    cells: ["DEMO-02", "INV-0015", "13 Jul 2026", "10,000", "1,800", "11,800"],
  },
  {
    row: 22,
    cells: ["DEMO-02", "INV-0016", "18 Jul 2026", "2,000", "360", "2,360"],
  },
  {
    row: 23,
    cells: ["DEMO-02", "INV-0017", "3 Aug 2026", "8,500", "1,530", "10,030"],
  },
  {
    row: 24,
    cells: ["DEMO-02", "INV-0018", "8 Aug 2026", "12,000", "2,160", "14,160"],
  },
  {
    row: 25,
    cells: ["DEMO-02", "INV-0019", "13 Aug 2026", "4,000", "720", "5,220"],
    note: {
      tone: "caught",
      title: "Total is PKR 500 too high",
      body: "Net 4,000.00 + tax 720.00 = 4,720.00, but the sheet says 5,220.00.",
      check: "Total equals subtotal + tax - discount · ruleset-1.1.0",
    },
  },
  {
    row: 26,
    cells: ["DEMO-02", "INV-0020", "18 Aug 2026", "7,500", "1,350", "8,850"],
  },
  {
    row: 27,
    cells: ["DEMO-02", "INV-0021", "3 Sep 2026", "2,500", "450", "2,950"],
  },
];

export const LEFT_ALONE_ROWS: LedgerRow[] = [
  {
    row: 6,
    cells: ["DEMO-01", "INV-0001", "3 Jul 2026", "10,000", "1,800", "11,800"],
  },
  {
    row: 10,
    cells: ["DEMO-01", "CN-0001", "24 Jul 2026", "-2,000", "-360", "-2,360"],
    note: {
      tone: "confirmed",
      title: "Credit note matched to INV-0001",
      body: "Linked by the reference written on it, never by guessing from amounts.",
      check: "Credit notes linked to an invoice · ruleset-1.1.0",
    },
  },
  {
    row: 11,
    cells: ["DEMO-01", "INV-0005", "3 Aug 2026", "10,000", "1,800", "11,800"],
    note: {
      tone: "confirmed",
      title: "Same price as row 6, not a duplicate",
      body: "A repeated amount alone is ordinary trade. It is left alone.",
      check: "No duplicate numbers · ruleset-1.1.0",
    },
  },
];

export const TAX_COLUMNS = ["Business", "Period", "Input tax claimed"];
export const TAX_NUMERIC = [false, false, true];

export const TAX_ROWS: LedgerRow[] = [
  { row: 6, cells: ["DEMO-01", "Jul 2026", "2,200"] },
  { row: 7, cells: ["DEMO-01", "Aug 2026", "2,620"] },
  { row: 8, cells: ["DEMO-01", "Sep 2026", "3,040"] },
  { row: 9, cells: ["DEMO-02", "Jul 2026", "2,850"] },
  { row: 10, cells: ["DEMO-02", "Aug 2026", "3,270"] },
  { row: 11, cells: ["DEMO-02", "Sep 2026", "3,690"] },
  { row: 12, cells: ["DEMO-03", "Jul 2026", "3,500"] },
  { row: 13, cells: ["DEMO-03", "Aug 2026", "3,920"] },
  {
    row: 14,
    cells: ["DEMO-03", "Sep 2026", "12,540"],
    note: {
      tone: "caught",
      title: "Input tax well above this business's usual month",
      body: "12,540.00 against a median of 3,710.00, and above the 5,130.00 output tax on its September sales. Flagged for review, not as an error.",
      check: "Input tax in line with other periods · ruleset-1.1.0",
    },
  },
];
