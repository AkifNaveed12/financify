"use client";

import { useQuery } from "@tanstack/react-query";
import type { DocumentListParams } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";

export function useDocuments(params: DocumentListParams) {
  return useQuery({
    queryKey: ["documents", "list", params],
    queryFn: ({ signal }) => api.documents(params, signal),
    placeholderData: (prev) => prev,
  });
}
