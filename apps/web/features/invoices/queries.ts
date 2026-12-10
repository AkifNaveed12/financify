"use client";

import { useQuery } from "@tanstack/react-query";
import type { InvoiceListParams } from "@/lib/api/contract";
import { api } from "@/lib/api/endpoints";

export function useInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: ["invoices", "list", params],
    queryFn: ({ signal }) => api.invoices(params, signal),
    placeholderData: (prev) => prev,
  });
}

export function useInvoice(id: string) {
  return useQuery({ queryKey: ["invoices", "detail", id], queryFn: ({ signal }) => api.invoice(id, signal) });
}
