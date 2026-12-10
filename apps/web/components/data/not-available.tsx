/** Missing value marker: visually an em dash, announced as "Not available". */
export function NotAvailable({ label = "Not available" }: { label?: string }) {
  return (
    <span className="text-ink-disabled">
      <span aria-hidden>—</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
