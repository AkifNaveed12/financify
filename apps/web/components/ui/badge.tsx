import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

/** design.md §9.5: compact, soft semantic background, always carries text. */
export const badgeVariants = cva(
  "inline-flex h-[22px] shrink-0 items-center gap-1 whitespace-nowrap rounded-control border px-2 text-caption font-medium [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "border-neutral-200 bg-neutral-100 text-neutral-800",
        info: "border-info-100 bg-info-50 text-info-800",
        success: "border-success-100 bg-success-50 text-success-800",
        warning: "border-warning-100 bg-warning-50 text-warning-800",
        danger: "border-danger-100 bg-danger-50 text-danger-800",
        brand: "border-brand-100 bg-brand-50 text-brand-700",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}
