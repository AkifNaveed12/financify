"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReportListParams } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";

export function useReports(params: ReportListParams) {
  return useQuery({
    queryKey: ["reports", "list", params],
    queryFn: ({ signal }) => api.reports(params, signal),
    placeholderData: (prev) => prev,
  });
}

export function useReport(id: string) {
  return useQuery({ queryKey: ["reports", "detail", id], queryFn: ({ signal }) => api.report(id, signal) });
}
