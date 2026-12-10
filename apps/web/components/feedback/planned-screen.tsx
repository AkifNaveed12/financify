import { Construction } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "./empty-state";

/**
 * Placeholder for a route whose screen ships in a later phase (FRONTEND_DESIGN.md §12).
 * States plainly that the screen is not built; never shows sample data.
 */
export function PlannedScreen({ title, description, phase, endpoints }: { title: string; description: string; phase: 2 | 3; endpoints: string[] }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState
          icon={Construction}
          title={`This screen is scheduled for phase ${phase}`}
          description={
            <>
              It will read from{" "}
              {endpoints.map((e, i) => (
                <span key={e}>
                  {i > 0 ? ", " : ""}
                  <span className="identifier text-caption">{e}</span>
                </span>
              ))}
              .
            </>
          }
          action={
            <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>
              Back to overview
            </Link>
          }
        />
      </div>
    </>
  );
}
