import Link from "next/link";

/** Wordmark: a solid navy square with an "F" ledger rule; no gradients or glyph effects. */
export function BrandMark({ compact = false, href = "/dashboard" }: { compact?: boolean; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-control" aria-label={href === "/" ? "Financeify home" : "Financeify overview"}>
      <span aria-hidden className="flex size-8 items-center justify-center rounded-control bg-brand-900 text-white">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
          <path d="M4 13V3h8M4 8h6" />
          <path d="M9.5 12.5h3" className="text-teal-100" stroke="currentColor" />
        </svg>
      </span>
      {compact ? null : <span className="text-h4 font-semibold tracking-tight text-brand-950">Financeify</span>}
    </Link>
  );
}
