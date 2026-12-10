"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { FindingStatus, ReviewAction } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

const ACTIONS: { action: ReviewAction; label: string; hint: string }[] = [
  { action: "accept", label: "Accept", hint: "The issue is real and needs follow-up." },
  { action: "dismiss", label: "Dismiss", hint: "Not an issue. A reason is required." },
  { action: "resolve", label: "Resolve", hint: "The issue has been corrected." },
  { action: "mark_reviewed", label: "Mark reviewed", hint: "Seen, no decision yet." },
];

/** Accountant decision on a finding (api-specification.md §17). The decision is recorded in the audit history. */
export function ReviewPanel({ findingId, status }: { findingId: string; status: FindingStatus }) {
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.reviewFinding(findingId, { action: action!, reason: reason.trim() || null, note: note.trim() || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["findings"] });
      setAction(null);
      setReason("");
      setNote("");
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!action) return;
    if (action === "dismiss" && !reason.trim()) {
      setReasonError("Explain why this finding is being dismissed.");
      return;
    }
    setReasonError(null);
    mutation.mutate();
  };

  const field = "w-full rounded-control border border-line-strong bg-surface-card px-3 py-2 text-body text-ink placeholder:text-ink-muted focus-visible:border-brand-600";

  return (
    <Section title="Your review" description={`Current status: ${status.replace(/_/g, " ")}`}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {mutation.isSuccess ? <InlineAlert tone="success" title="Review recorded" /> : null}
        {mutation.isError ? <InlineAlert tone="danger" title="The review wasn't saved">{errorMessage(mutation.error)}</InlineAlert> : null}
        <fieldset>
          <legend className="mb-2 text-label font-medium text-neutral-800">Decision</legend>
          <div className="grid gap-2">
            {ACTIONS.map((a) => (
              <label
                key={a.action}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-control border px-3 py-2.5 transition-colors",
                  action === a.action ? "border-brand-600 bg-brand-50" : "border-line hover:bg-surface-subtle",
                )}
              >
                <input type="radio" name="action" value={a.action} checked={action === a.action} onChange={() => setAction(a.action)} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block text-body font-medium text-ink">{a.label}</span>
                  <span className="block text-caption text-ink-muted">{a.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {action === "dismiss" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="review-reason">Reason</Label>
            <textarea
              id="review-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={field}
              aria-invalid={Boolean(reasonError)}
              aria-describedby={reasonError ? "review-reason-error" : undefined}
            />
            {reasonError ? (
              <p id="review-reason-error" className="text-caption text-danger-700">
                {reasonError}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="review-note">
            Note <span className="font-normal text-ink-muted">(optional)</span>
          </Label>
          <textarea id="review-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
        </div>
        <Button type="submit" disabled={!action} loading={mutation.isPending}>
          Record decision
        </Button>
      </form>
    </Section>
  );
}
