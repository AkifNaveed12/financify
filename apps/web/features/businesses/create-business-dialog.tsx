"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Business, BusinessCreate } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/api/errors";
import { businessKeys } from "./queries";

type Errors = Partial<Record<"name" | "sector" | "currency", string>>;

export function validateBusiness(input: BusinessCreate): Errors {
  const errors: Errors = {};
  if (!input.name.trim()) errors.name = "Enter the business name.";
  else if (input.name.trim().length > 200) errors.name = "Use 200 characters or fewer.";
  if (input.sector && input.sector.length > 50) errors.sector = "Use 50 characters or fewer.";
  if (input.currency && !/^[A-Z]{3}$/.test(input.currency)) errors.currency = "Use a 3-letter ISO code, for example PKR.";
  return errors;
}

export function CreateBusinessDialog({ onCreated }: { onCreated?: (b: Business) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: api.createBusiness,
    onSuccess: (business) => {
      queryClient.invalidateQueries({ queryKey: businessKeys.all });
      ref.current?.close();
      onCreated?.(business);
    },
  });

  const open = () => {
    setErrors({});
    mutation.reset();
    ref.current?.showModal();
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input: BusinessCreate = {
      name: String(form.get("name") ?? "").trim(),
      sector: String(form.get("sector") ?? "").trim() || null,
      currency: String(form.get("currency") ?? "").trim().toUpperCase() || undefined,
    };
    const found = validateBusiness(input);
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate(input);
  };

  return (
    <>
      <Button onClick={open}>
        <Plus aria-hidden />
        Add business
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="create-business-title"
        className="m-auto w-[min(480px,calc(100vw-32px))] rounded-panel border border-line bg-surface-card p-0 shadow-dialog backdrop:bg-neutral-950/30"
      >
        <form onSubmit={submit} noValidate>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              <h2 id="create-business-title" className="text-h3 font-semibold text-ink">
                Add business
              </h2>
              <p className="text-caption text-ink-muted">Uploaded documents and reports are filed under a business.</p>
            </div>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Close" onClick={() => ref.current?.close()}>
              <X aria-hidden />
            </Button>
          </div>
          <div className="flex flex-col gap-4 px-6 py-5">
            {mutation.isError ? <InlineAlert tone="danger" title="The business wasn't created">{errorMessage(mutation.error)}</InlineAlert> : null}
            <Field id="business-name" label="Business name" error={errors.name}>
              <Input id="business-name" name="name" autoComplete="organization" required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "business-name-error" : undefined} />
            </Field>
            <Field id="business-sector" label="Sector" optional error={errors.sector}>
              <Input id="business-sector" name="sector" placeholder="For example, Retail" />
            </Field>
            <Field id="business-currency" label="Reporting currency" optional error={errors.currency} hint="3-letter ISO code. Defaults to PKR.">
              <Input
                id="business-currency"
                name="currency"
                maxLength={3}
                placeholder="PKR"
                className="w-28 uppercase"
                aria-invalid={Boolean(errors.currency)}
                aria-describedby={errors.currency ? "business-currency-error" : "business-currency-hint"}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
            <Button type="button" variant="secondary" onClick={() => ref.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Add business
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Field({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {optional ? <span className="ml-1 font-normal text-ink-muted">(optional)</span> : null}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-caption text-danger-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-caption text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
