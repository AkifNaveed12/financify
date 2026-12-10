"use client";

import { CircleAlert, PlugZap, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiBaseUrl } from "@/lib/api/client";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

type ErrorStateProps = { error: unknown; onRetry?: () => void; title?: string; className?: string };

/** A failed request, distinct from an empty result. Shows the request ID small, for support. */
export function ErrorState({ error, onRetry, title, className }: ErrorStateProps) {
  const api = isApiError(error) ? error : null;
  const unreachable = api?.kind === "network" || api?.kind === "timeout";
  const notAvailable = api?.isNotAvailable;
  const Icon = unreachable ? PlugZap : CircleAlert;
  const heading =
    title ?? (unreachable ? "Can't reach the API" : notAvailable ? "Not available yet" : "This couldn't be loaded");

  return (
    <div role="alert" className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <div
        className={cn(
          "mb-4 flex size-10 items-center justify-center rounded-card border",
          notAvailable ? "border-line bg-surface-card text-neutral-600" : "border-danger-100 bg-danger-50 text-danger-700",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </div>
      <p className="text-h4 font-semibold text-ink">{heading}</p>
      <p className="mt-1 max-w-md text-body text-ink-muted">{errorMessage(error)}</p>
      {unreachable ? (
        <p className="mt-2 text-caption text-ink-muted">
          API: <span className="identifier">{apiBaseUrl()}</span>
        </p>
      ) : null}
      {onRetry && !notAvailable ? (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          <RotateCw aria-hidden />
          Try again
        </Button>
      ) : null}
      {api?.requestId ? (
        <p className="mt-4 text-caption text-ink-disabled">
          Reference <span className="identifier">{api.requestId}</span>
        </p>
      ) : null}
    </div>
  );
}
