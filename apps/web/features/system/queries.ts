"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/endpoints";

export const useHealth = () =>
  useQuery({ queryKey: ["system", "health"], queryFn: ({ signal }) => api.health(signal), retry: false });
export const useReady = () =>
  useQuery({ queryKey: ["system", "ready"], queryFn: ({ signal }) => api.ready(signal), retry: false });
export const useMeta = () =>
  useQuery({ queryKey: ["system", "meta"], queryFn: ({ signal }) => api.meta(signal), retry: false, staleTime: 300_000 });
