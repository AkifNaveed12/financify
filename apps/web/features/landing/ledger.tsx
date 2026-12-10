"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { LedgerRow, NoteTone } from "./ledger-data";

const TONE: Record<
  NoteTone,
  { row: string; note: string; rule: string; label: string }
> = {
  caught: {
    row: "bg-warning-50",
    note: "text-warning-900",
    rule: "bg-warning-600",
    label: "Needs review",
  },
  confirmed: {
    row: "bg-surface-card",
    note: "text-teal-800",
    rule: "bg-teal-600",
    label: "Checked",
  },
};

/** One worksheet: row numbers and figures in mono, margin notes in a gutter joined to their row. */
export function Sheet({
  columns,
  numeric,
  rows,
  caption,
}: {
  columns: string[];
  numeric: boolean[];
  rows: LedgerRow[];
  caption: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="ledger w-full border-separate border-spacing-0 text-body">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-caption text-ink-muted">
            <th
              scope="col"
              className="w-12 border-b border-line bg-surface-subtle py-2 pr-3 pl-4 text-right font-medium"
            >
              Row
            </th>
            {columns.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={cn(
                  "border-b border-line bg-surface-subtle px-3 py-2 font-medium",
                  numeric[i] ? "text-right" : "text-left",
                  (i === 2 || i === 0) &&
                    columns.length > 3 &&
                    "hidden sm:table-cell",
                )}
              >
                {c}
              </th>
            ))}
            <th
              scope="col"
              className="hidden w-[38%] py-2 pl-8 text-left font-medium lg:table-cell"
            >
              Review notes
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <SheetRow
              key={r.row}
              r={r}
              numeric={numeric}
              wide={columns.length > 3}
              span={columns.length + 1}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SheetRow({
  r,
  numeric,
  wide,
  span,
}: {
  r: LedgerRow;
  numeric: boolean[];
  wide: boolean;
  span: number;
}) {
  const tone = r.note ? TONE[r.note.tone] : null;
  const noteId = useId();
  // the sheet is white paper; the notes gutter stays on the page ground
  const cell = cn(
    "border-b border-line transition-colors group-hover/row:bg-brand-50 group-focus-within/row:bg-brand-50",
    tone?.row ?? "bg-surface-card",
  );
  return (
    <>
      <tr className="group/row" aria-describedby={r.note ? noteId : undefined}>
        <td
          className={cn(
            cell,
            "identifier py-2.5 pr-3 pl-4 text-right text-caption text-ink-muted",
          )}
        >
          {r.row}
        </td>
        {r.cells.map((c, i) => (
          <td
            key={i}
            className={cn(
              cell,
              "px-3 py-2.5 whitespace-nowrap",
              numeric[i]
                ? "identifier text-right text-ink"
                : "text-ink-secondary",
              i === 1 && "identifier text-ink",
              (i === 2 || i === 0) && wide && "hidden sm:table-cell",
              r.note?.tone === "caught" &&
                numeric[i] &&
                i === r.cells.length - 1 &&
                "font-medium text-warning-900",
            )}
          >
            {c}
          </td>
        ))}
        <td className="hidden py-2 pl-0 align-middle lg:table-cell">
          {r.note && tone ? (
            <div id={noteId} className="flex items-start gap-3">
              <span
                aria-hidden
                className={cn(
                  "leader mt-3 h-px w-8 shrink-0 origin-left",
                  tone.rule,
                )}
              />
              <Note note={r.note} tone={tone} />
            </div>
          ) : null}
        </td>
      </tr>
      {r.note && tone ? (
        <tr className={cn("lg:hidden", tone.row)}>
          <td
            colSpan={span}
            className="border-b border-line px-4 pt-0 pb-3 pl-16"
          >
            <Note note={r.note} tone={tone} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Note({
  note,
  tone,
}: {
  note: NonNullable<LedgerRow["note"]>;
  tone: (typeof TONE)[NoteTone];
}) {
  return (
    // Focusable so keyboard users get the same row highlight as hover (focus-within on the row).
    <p
      tabIndex={0}
      className={cn("max-w-[44ch] rounded-xs text-label", tone.note)}
    >
      <span className="font-semibold underline-offset-4 group-focus-within/row:underline group-hover/row:underline">
        {note.title}
      </span>
      <span className="sr-only"> ({tone.label})</span>
      <span className="block text-caption text-ink-secondary">{note.body}</span>
      <span className="identifier mt-1 block text-[11px] text-ink-muted">
        {note.check}
      </span>
    </p>
  );
}

export type SheetTab = { id: string; label: string; content: React.ReactNode };

/** Spreadsheet-style tabs; arrow keys move between them (WAI-ARIA tabs pattern). */
export function SheetTabs({
  tabs,
  label,
  file,
  notice,
}: {
  tabs: SheetTab[];
  label: string;
  /** File name shown above the tabs, like a spreadsheet window. */
  file?: string;
  /** A line under the sheet with a button that opens another tab (serialisable from a server page). */
  notice?: { text: string; action: string; tabId: string };
}) {
  const [active, setActive] = useState(0);
  const show = (id: string) =>
    setActive(
      Math.max(
        0,
        tabs.findIndex((t) => t.id === id),
      ),
    );
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const move = (i: number) => {
    const next = (i + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  };
  return (
    <div>
      {file ? (
        <p className="identifier truncate border-b border-line px-4 py-2 text-caption text-ink-muted">
          {file}
        </p>
      ) : null}
      <div
        role="tablist"
        aria-label={label}
        className="flex gap-1 overflow-x-auto px-2 pt-2"
      >
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={active === i}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") move(i + 1);
              if (e.key === "ArrowLeft") move(i - 1);
            }}
            className={cn(
              "shrink-0 rounded-t-control border border-b-0 px-3 py-2 text-label font-medium whitespace-nowrap transition-colors sm:px-4",
              active === i
                ? "border-line bg-surface-card text-ink"
                : "border-transparent text-ink-muted hover:bg-surface-subtle hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={active !== i}
          className="border-t border-line"
        >
          {t.content}
        </div>
      ))}
      {notice ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-4 py-3 text-label text-ink-secondary">
          {notice.text}
          <button
            type="button"
            onClick={() => {
              show(notice.tabId);
              refs.current[
                tabs.findIndex((t) => t.id === notice.tabId)
              ]?.focus();
            }}
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            {notice.action}
          </button>
        </p>
      ) : null}
    </div>
  );
}
