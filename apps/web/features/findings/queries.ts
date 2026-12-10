"use client";

import { useQuery } from "@tanstack/react-query";
import type { FindingListParams } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";

export function useFindings(params: FindingListParams) {
  return useQuery({
    queryKey: ["findings", "list", params],
    queryFn: ({ signal }) => api.findings(params, signal),
    placeholderData: (prev) => prev,
  });
}

export function useFinding(id: string) {
  return useQuery({ queryKey: ["findings", "detail", id], queryFn: ({ signal }) => api.finding(id, signal) });
}
