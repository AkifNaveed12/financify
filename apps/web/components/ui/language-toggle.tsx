"use client";

import type { Language } from "@/lib/api/contract";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Language; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "ur", label: "اردو", lang: "ur" },
];

/** Two-option switch for explanation language. */
export function LanguageToggle({
  value,
  onChange,
  label = "Explanation language",
}: {
  value: Language;
  onChange: (v: Language) => void;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-control border border-line-strong bg-surface-card p-0.5">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.lang}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-xs px-3 py-1 text-label font-medium transition-colors",
            o.value === "ur" && "urdu py-0 text-body leading-7",
            value === o.value ? "bg-brand-50 text-brand-800" : "text-ink-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// A run of Latin letters, digits and their joiners: dates, INV-0019, PKR 500.00, sheet names.
const LTR_RUN = /([A-Za-z0-9](?:[A-Za-z0-9.,:'’\-/_ ]*[A-Za-z0-9.)])?)/g;

/**
 * Urdu text with every Latin/number run isolated left-to-right, so "3 Jul 2026" or
 * "INV-0019" keeps its own order inside a right-to-left sentence (design.md 14.4).
 */
export function Bidi({ text }: { text: string }) {
  const parts = text.split(LTR_RUN);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <bdi key={i} dir="ltr" className="font-sans whitespace-nowrap">
            {part}
          </bdi>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Text in the chosen language: Urdu gets direction, face and Nastaliq leading; English passes through. */
export function T({ language, text }: { language: Language; text: string }) {
  return language === "ur" ? <Bidi text={text} /> : <>{text}</>;
}

/** Wraps Urdu text: right-to-left, Urdu face; English passes through unchanged. */
export function LangText({ language, className, children }: { language: Language; className?: string; children: React.ReactNode }) {
  return language === "ur" ? (
    // Nastaliq stacks letters diagonally: children's text-* line-heights are overridden on purpose.
    <div dir="rtl" lang="ur" className={cn("urdu text-right [&_*]:leading-[2.3]", className)}>
      {children}
    </div>
  ) : (
    <div className={className}>{children}</div>
  );
}
