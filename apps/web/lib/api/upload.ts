import { authHeaders, buildUrl, newRequestId } from "./client";
import type { ItemResponse, UploadResponse } from "./contract";
import { ApiError } from "./errors";

export type UploadProgress = { loaded: number; total: number };

/**
 * POST /api/v1/uploads (api-specification.md §10.1). Uses XHR because fetch cannot
 * report upload byte progress. The idempotency key lets a retry of the same
 * selection be recognised by the server instead of creating a duplicate upload.
 */
export async function uploadFiles(opts: {
  files: File[];
  businessId: string;
  idempotencyKey: string;
  onProgress?: (p: UploadProgress) => void;
  signal?: AbortSignal;
}): Promise<UploadResponse> {
  const form = new FormData();
  for (const file of opts.files) form.append("files", file, file.name);
  form.append("business_id", opts.businessId);
  const headers = { ...(await authHeaders()), "Idempotency-Key": opts.idempotencyKey, "X-Request-ID": newRequestId(), Accept: "application/json" };

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", buildUrl("/api/v1/uploads"));
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress?.({ loaded: e.loaded, total: e.total });
    };
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body && typeof body === "object" && "data" in body) {
        resolve((body as ItemResponse<UploadResponse>).data);
        return;
      }
      const env = (body as { error?: { code?: string; message?: string; request_id?: string; details?: [] } } | null)?.error;
      reject(
        new ApiError({
          status: xhr.status,
          code: env?.code ?? (xhr.status === 404 ? "ENDPOINT_NOT_FOUND" : `HTTP_${xhr.status}`),
          message: env?.message ?? "The upload failed.",
          requestId: env?.request_id ?? xhr.getResponseHeader("X-Request-ID"),
          details: env?.details,
        }),
      );
    };
    xhr.onerror = () => reject(new ApiError({ status: 0, code: "NETWORK_ERROR", message: "The API could not be reached.", kind: "network" }));
    xhr.ontimeout = () => reject(new ApiError({ status: 0, code: "TIMEOUT", message: "The upload timed out.", kind: "timeout" }));
    opts.signal?.addEventListener("abort", () => xhr.abort());
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    xhr.send(form);
  });
}

/** Polling interval for a job: 2s for the first 30s, then 5s until 2 minutes, then 10s (§11.3). */
export function jobPollInterval(elapsedMs: number): number {
  if (elapsedMs < 30_000) return 2_000;
  if (elapsedMs < 120_000) return 5_000;
  return 10_000;
}
