import type { ComponentType } from "react";
import { CircleAlert, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { StatusView, Tone } from "@/lib/status";
import { NotAvailable } from "./not-available";

const ICON: Record<Tone, ComponentType<{ className?: string; "aria-hidden"?: boolean }> | null> = {
  neutral: null,
  info: Clock,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

/** Status is always text; the icon reinforces tone for non-color perception (design.md §12). */
export function StatusBadge({ view, icon = true }: { view: StatusView | null; icon?: boolean }) {
  if (!view) return <NotAvailable />;
  const Icon = icon ? ICON[view.tone] : null;
  return (
    <Badge tone={view.tone}>
      {Icon ? <Icon aria-hidden /> : null}
      {view.label}
    </Badge>
  );
}
