"use client";

import { useQuery } from "@tanstack/react-query";
import type { BusinessListParams } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";

export const businessKeys = {
  all: ["businesses"] as const,
  list: (params: BusinessListParams) => ["businesses", "list", params] as const,
  detail: (id: string) => ["businesses", "detail", id] as const,
};

export function useBusinesses(params: BusinessListParams) {
  return useQuery({
    queryKey: businessKeys.list(params),
    queryFn: ({ signal }) => api.businesses(params, signal),
    placeholderData: (prev) => prev,
  });
}

export function useBusiness(id: string | undefined) {
  return useQuery({
    queryKey: businessKeys.detail(id ?? ""),
    queryFn: ({ signal }) => api.business(id!, signal),
    enabled: Boolean(id),
  });
}
