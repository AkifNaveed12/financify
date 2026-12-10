import type { ItemResponse, ListResponse } from "./contract";
import { ApiError, errorFromResponse } from "./errors";

const TIMEOUT_MS = 20_000;

export function apiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");
}

type Query = Record<string, string | number | boolean | null | undefined>;

/** Supplies a bearer token when a session exists (wired to Supabase Auth in Phase 3). */
let tokenProvider: (() => Promise<string | null>) | null = null;
export function setAccessTokenProvider(provider: (() => Promise<string | null>) | null) {
  tokenProvider = provider;
}

export function buildUrl(path: string, query?: Query): string {
  const url = new URL(apiBaseUrl() + path);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  return url.toString();
}

export function newRequestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function authHeaders(): Promise<Record<string, string>> {
  const token = tokenProvider ? await tokenProvider() : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH";
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Override the default timeout, e.g. for an LLM-backed request. */
  timeoutMs?: number;
};

/** Raw JSON request against the public FastAPI API. Throws ApiError on any failure. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-ID": newRequestId(),
    ...(await authHeaders()),
    ...options.headers,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal,
      cache: "no-store",
    });
  } catch (cause) {
    if (options.signal?.aborted) throw cause; // caller cancelled; let the query layer discard it
    const timedOut = timeout.aborted;
    throw new ApiError({
      status: 0,
      code: timedOut ? "TIMEOUT" : "NETWORK_ERROR",
      message: timedOut ? "The request timed out." : "The API could not be reached.",
      kind: timedOut ? "timeout" : "network",
    });
  }

  if (!response.ok) throw await errorFromResponse(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** GET a single resource wrapped in the §5.1 `{ data, meta }` envelope. */
export async function getItem<T>(path: string, query?: Query, signal?: AbortSignal): Promise<T> {
  const body = await apiRequest<ItemResponse<T>>(path, { query, signal });
  return body.data;
}

/** GET a cursor-paginated list in the §5.1 list envelope. */
export function getList<T>(path: string, query?: Query, signal?: AbortSignal): Promise<ListResponse<T>> {
  return apiRequest<ListResponse<T>>(path, { query, signal });
}
