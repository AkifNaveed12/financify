"use client";

import { ErrorState } from "@/components/feedback/error-state";

export default function WorkspaceError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="rounded-card border border-line bg-surface-card">
      <ErrorState error={error} onRetry={retry} title="This page couldn't be displayed" />
    </div>
  );
}
