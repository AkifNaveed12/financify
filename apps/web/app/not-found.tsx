import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <BrandMark />
      <div>
        <p className="identifier text-label text-ink-muted">404</p>
        <h1 className="mt-2 text-h2 font-semibold text-ink">Page not found</h1>
        <p className="mt-2 max-w-md text-body text-ink-muted">The address may be mistyped, or the page has moved.</p>
      </div>
      <Link href="/dashboard" className={buttonVariants({ variant: "primary" })}>
        Go to overview
      </Link>
    </main>
  );
}
