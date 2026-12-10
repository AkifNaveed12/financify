import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

const TONES = {
  info: { icon: Info, box: "border-info-100 bg-info-50", text: "text-info-800" },
  warning: { icon: TriangleAlert, box: "border-warning-100 bg-warning-50", text: "text-warning-900" },
  danger: { icon: CircleAlert, box: "border-danger-100 bg-danger-50", text: "text-danger-900" },
  success: { icon: CircleCheck, box: "border-success-100 bg-success-50", text: "text-success-800" },
} as const;

type InlineAlertProps = {
  tone?: keyof typeof TONES;
  title: string;
  children?: React.ReactNode;
  className?: string;
};

/** Persistent inline message for warnings, limitations and failures that need attention. */
export function InlineAlert({ tone = "info", title, children, className }: InlineAlertProps) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div role={tone === "danger" ? "alert" : "note"} className={cn("flex gap-3 rounded-card border p-4", t.box, className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", t.text)} aria-hidden />
      <div className={cn("min-w-0 text-body", t.text)}>
        <p className="font-semibold">{title}</p>
        {children ? <div className="mt-1 [&_li]:ml-4 [&_li]:list-disc">{children}</div> : null}
      </div>
    </div>
  );
}
