"use client";

import { FileUp, Trash2, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/data/status-badge";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { useBusinesses } from "@/features/businesses/queries";
import { useMeta } from "@/features/system/queries";
import { useBusinessContext } from "@/hooks/use-business-context";
import type { UploadResponse } from "@/lib/api/contract";
import { errorMessage } from "@/lib/api/errors";
import { newRequestId } from "@/lib/api/client";
import { uploadFiles, type UploadProgress } from "@/lib/api/upload";
import { formatBytes } from "@/lib/format/bytes";
import { jobStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { checkFile, uploadRules } from "./file-rules";
import { JobTracker } from "./job-tracker";

type Phase = "select" | "uploading" | "done";

export function UploadScreen() {
  const { businessId, setBusinessId, withBusiness } = useBusinessContext();
  const businesses = useBusinesses({ limit: 100 });
  const firstBusiness = businesses.data?.data[0]?.business_id;
  // Uploads are always filed under a business: default to the first one instead of blocking.
  useEffect(() => {
    if (!businessId && firstBusiness) setBusinessId(firstBusiness);
  }, [businessId, firstBusiness, setBusinessId]);
  const meta = useMeta();
  const rules = uploadRules(meta.data);
  const [files, setFiles] = useState<File[]>([]);
  const [phase, setPhase] = useState<Phase>("select");
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const keyRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const checks = files.map((file) => ({ file, error: checkFile(file, rules) }));
  const valid = checks.filter((c) => !c.error).map((c) => c.file);
  const tooMany = valid.length > rules.maxFiles;

  const add = (list: FileList | null) => {
    if (!list) return;
    // Copy now: the input is reset right after this call, which empties its live FileList.
    const picked = Array.from(list);
    keyRef.current = null; // a different selection is a different upload
    setError(null);
    setFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}`));
      return [...prev, ...picked.filter((f) => !seen.has(`${f.name}:${f.size}`))];
    });
  };

  const remove = (file: File) => {
    keyRef.current = null;
    setFiles((prev) => prev.filter((f) => f !== file));
  };

  const start = async () => {
    if (!businessId || valid.length === 0 || tooMany) return;
    keyRef.current ??= newRequestId();
    abortRef.current = new AbortController();
    setPhase("uploading");
    setError(null);
    setProgress(null);
    try {
      const res = await uploadFiles({ files: valid, businessId, idempotencyKey: keyRef.current, onProgress: setProgress, signal: abortRef.current.signal });
      setResult(res);
      setPhase("done");
    } catch (e) {
      setPhase("select");
      if (!(e instanceof DOMException && e.name === "AbortError")) setError(e);
    }
  };

  const reset = () => {
    setFiles([]);
    setResult(null);
    setPhase("select");
    keyRef.current = null;
  };

  return (
    <>
      <PageHeader title="Upload documents" description="Send invoices, payment records and credit notes for review. Files are stored privately." />

      {!businessId ? (
        <InlineAlert tone="warning" title="Choose a business first" className="mb-6">
          Every upload is filed under a business. Select one in the top bar, or{" "}
          <Link href="/businesses" className="font-semibold underline">
            add a business
          </Link>
          .
        </InlineAlert>
      ) : null}

      {phase === "done" && result ? (
        <UploadResult result={result} withBusiness={withBusiness} onAnother={reset} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (phase === "select") add(e.dataTransfer.files);
              }}
              className={cn(
                "flex flex-col items-center rounded-card border-2 border-dashed px-6 py-12 text-center transition-colors",
                dragging ? "border-brand-500 bg-brand-50" : "border-line-strong bg-surface-card",
              )}
            >
              <div className="mb-4 flex size-11 items-center justify-center rounded-card bg-brand-50 text-brand-700">
                <UploadCloud className="size-5" aria-hidden />
              </div>
              <p className="text-h4 font-semibold text-ink">Drag files here</p>
              <p className="mt-1 text-body text-ink-muted">
                {rules.extensions.join(", ")} · up to {rules.maxMb} MB each · {rules.maxFiles} files per upload
              </p>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={rules.extensions.join(",")}
                className="sr-only"
                id="upload-input"
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
                disabled={phase !== "select"}
              />
              <Button variant="secondary" className="mt-5" onClick={() => inputRef.current?.click()} disabled={phase !== "select"}>
                <FileUp aria-hidden />
                Choose files
              </Button>
            </div>

            {error ? (
              <InlineAlert tone="danger" title="The upload didn't complete">
                {errorMessage(error)} Your selection is kept, so you can try again.
              </InlineAlert>
            ) : null}

            {files.length > 0 ? (
              <Section title="Selected files" description={`${valid.length} ready · ${checks.length - valid.length} with problems`} bodyClassName="p-0">
                <ul className="divide-y divide-line">
                  {checks.map(({ file, error: problem }) => (
                    <li key={`${file.name}:${file.size}`} className="flex items-center gap-4 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body font-medium text-ink" title={file.name}>
                          {file.name}
                        </p>
                        <p className={cn("text-caption", problem ? "text-danger-700" : "text-ink-muted")}>{problem ?? formatBytes(file.size)}</p>
                      </div>
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${file.name}`} onClick={() => remove(file)} disabled={phase !== "select"}>
                        <Trash2 aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
          </div>

          <Section title="Send for review" className="h-fit">
            <div className="flex flex-col gap-4">
              {tooMany ? <InlineAlert tone="warning" title={`Select at most ${rules.maxFiles} files`} /> : null}
              {phase === "uploading" ? (
                <div aria-live="polite">
                  <div
                    role="progressbar"
                    aria-label="Upload progress"
                    aria-valuemin={0}
                    aria-valuemax={progress?.total ?? 100}
                    aria-valuenow={progress?.loaded ?? 0}
                    className="h-2 overflow-hidden rounded-full bg-neutral-100"
                  >
                    <div
                      className="h-full bg-brand-600 transition-[width]"
                      style={{ width: progress ? `${(progress.loaded / progress.total) * 100}%` : "0%" }}
                    />
                  </div>
                  <p className="mt-2 text-caption text-ink-muted">
                    {progress ? `${formatBytes(progress.loaded)} of ${formatBytes(progress.total)} sent` : "Starting upload…"}
                  </p>
                </div>
              ) : (
                <p className="text-body text-ink-muted">
                  {valid.length === 0 ? "No files selected yet." : `${valid.length} file${valid.length === 1 ? "" : "s"} will be uploaded.`}
                </p>
              )}
              <Button onClick={start} loading={phase === "uploading"} disabled={!businessId || valid.length === 0 || tooMany}>
                Upload {valid.length > 0 ? valid.length : ""} file{valid.length === 1 ? "" : "s"}
              </Button>
              {phase === "uploading" ? (
                <Button variant="ghost" onClick={() => abortRef.current?.abort()}>
                  Cancel upload
                </Button>
              ) : null}
            </div>
          </Section>
        </div>
      )}
    </>
  );
}

function UploadResult({ result, withBusiness, onAnother }: { result: UploadResponse; withBusiness: (h: string) => string; onAnother: () => void }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Section title="Processing" className="lg:col-span-2">
        {result.job_id ? (
          <JobTracker jobId={result.job_id} withBusiness={withBusiness} />
        ) : (
          <div className="flex flex-col gap-4">
            <StatusBadge view={jobStatus(result.status)} />
            {result.report_id ? (
              <Link href={withBusiness(`/reports/${result.report_id}`)} className={cn(buttonVariants({ variant: "primary" }), "w-fit")}>
                Open report
              </Link>
            ) : null}
          </div>
        )}
      </Section>
      <Section title="Files" description={`${result.accepted_files.length} accepted · ${result.rejected_files.length} rejected`} bodyClassName="p-0">
        <ul className="divide-y divide-line">
          {result.accepted_files.map((f) => (
            <li key={f.file_id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="truncate text-body text-ink" title={f.filename}>
                {f.filename}
              </span>
              <StatusBadge view={{ label: "Accepted", tone: "success" }} />
            </li>
          ))}
          {result.rejected_files.map((f) => (
            <li key={f.filename} className="px-5 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-body text-ink" title={f.filename}>
                  {f.filename}
                </span>
                <StatusBadge view={{ label: "Rejected", tone: "danger" }} />
              </div>
              {f.message ? <p className="mt-1 text-caption text-danger-700">{f.message}</p> : null}
            </li>
          ))}
        </ul>
        <div className="border-t border-line p-4">
          <Button variant="secondary" className="w-full" onClick={onAnother}>
            Upload more files
          </Button>
        </div>
      </Section>
    </div>
  );
}
