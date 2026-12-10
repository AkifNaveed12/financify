import { afterEach, describe, expect, it, vi } from "vitest";
import { getItem, getList } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => vi.unstubAllGlobals());

describe("api client", () => {
  it("unwraps the single-resource envelope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ data: { id: "b1" }, meta: { request_id: "r" } })));
    await expect(getItem<{ id: string }>("/api/v1/businesses/b1")).resolves.toEqual({ id: "b1" });
  });

  it("returns list data with cursor pagination and drops empty query params", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ data: [], pagination: { limit: 25, next_cursor: null, has_more: false }, meta: { request_id: "r" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await getList("/api/v1/findings", { limit: 25, cursor: null, business_id: "" });
    expect(result.pagination.has_more).toBe(false);
    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.has("cursor")).toBe(false);
    expect(url.searchParams.has("business_id")).toBe(false);
  });

  it("parses the standard error envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ error: { code: "NOT_FOUND", message: "Missing.", request_id: "req_1", details: [] } }, 404),
      ),
    );
    const error = await getItem("/api/v1/invoices/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("NOT_FOUND");
    expect((error as ApiError).requestId).toBe("req_1");
    expect((error as ApiError).isNotAvailable).toBe(false);
  });

  it("treats a non-envelope 404 as an endpoint that is not available yet", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ detail: "Not Found" }, 404)));
    const error = (await getItem("/api/v1/meta").catch((e: unknown) => e)) as ApiError;
    expect(error.isNotAvailable).toBe(true);
  });

  it("maps transport failures to NETWORK_ERROR with plain copy", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const error = (await getItem("/health").catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe("NETWORK_ERROR");
    expect(errorMessage(error)).toMatch(/Can't reach/);
  });
});
