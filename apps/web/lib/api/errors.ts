import type { ApiErrorEnvelope } from "./contract";

export type ApiErrorKind = "network" | "timeout" | "http";

/** A failed API call, normalised from the §5.2 error envelope or a transport failure. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly details: NonNullable<ApiErrorEnvelope["error"]["details"]>;
  readonly kind: ApiErrorKind;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    requestId?: string | null;
    details?: ApiErrorEnvelope["error"]["details"];
    kind?: ApiErrorKind;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId ?? null;
    this.details = init.details ?? [];
    this.kind = init.kind ?? "http";
  }

  /**
   * Endpoint not implemented yet (P1 capability not deployed). FastAPI answers an unknown
   * route with a non-envelope 404, which errorFromResponse maps to ENDPOINT_NOT_FOUND.
   */
  get isNotAvailable() {
    return this.code === "ENDPOINT_NOT_FOUND" || this.status === 405 || this.status === 501;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

/** Parse an error body; falls back to a status-derived code when the body is not the envelope. */
export async function errorFromResponse(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON error body (proxy, HTML error page). Fall through to status mapping.
  }
  const envelope = body as Partial<ApiErrorEnvelope> | null;
  const headerId = response.headers.get("X-Request-ID");
  if (envelope?.error && typeof envelope.error.code === "string") {
    return new ApiError({
      status: response.status,
      code: envelope.error.code,
      message: envelope.error.message ?? "The request failed.",
      requestId: envelope.error.request_id ?? headerId,
      details: envelope.error.details,
    });
  }
  return new ApiError({
    status: response.status,
    code: response.status === 404 ? "ENDPOINT_NOT_FOUND" : `HTTP_${response.status}`,
    message: response.statusText || "The request failed.",
    requestId: headerId,
  });
}

/** Plain-language copy for stable codes (api-specification.md §23). Falls back to the server's safe message. */
const MESSAGES: Record<string, string> = {
  NETWORK_ERROR: "Can't reach the Financeify API. Check your connection or try again shortly.",
  TIMEOUT: "The API took too long to respond. Try again.",
  UNAUTHENTICATED: "Your session has ended. Sign in again to continue.",
  FORBIDDEN: "You don't have permission to view this.",
  NOT_FOUND: "This item doesn't exist or isn't available to you.",
  ENDPOINT_NOT_FOUND: "This capability isn't available from the API yet.",
  EMPTY_UPLOAD: "Select at least one supported file to upload.",
  UNSUPPORTED_FILE_TYPE: "One or more files aren't a supported type.",
  FILE_TOO_LARGE: "One or more files are larger than the upload limit.",
  INVALID_ARCHIVE: "The ZIP archive couldn't be read safely. Check its contents and try again.",
  DUPLICATE_UPLOAD: "These files were already uploaded for this business.",
  RATE_LIMIT_EXCEEDED: "Too many requests. Wait a moment, then try again.",
  PROCESSING_CAPACITY_EXCEEDED: "Processing is at capacity right now. Try again in a few minutes.",
  DATABASE_UNAVAILABLE: "The service is temporarily unavailable. Try again shortly.",
  STORAGE_UNAVAILABLE: "File storage is temporarily unavailable. Try again shortly.",
  INTERNAL_ERROR: "Something went wrong on the server. Try again.",
};

export function errorMessage(error: unknown): string {
  if (isApiError(error)) {
    return MESSAGES[error.code] ?? error.message ?? "The request failed.";
  }
  return "Something went wrong. Try again.";
}
