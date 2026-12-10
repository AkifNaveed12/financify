import { BrandMark } from "@/components/layout/brand-mark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface-app px-4 py-12">
      <div className="mb-8">
        <BrandMark />
      </div>
      <div className="w-full max-w-[400px] rounded-panel border border-line bg-surface-card p-6 sm:p-8">{children}</div>
      <p className="mt-6 max-w-sm text-center text-caption text-ink-muted">
        Financeify flags issues for review. Every finding needs an accountant&apos;s judgement.
      </p>
    </main>
  );
}
