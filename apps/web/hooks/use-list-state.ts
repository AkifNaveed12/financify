"use client";

import { useState } from "react";
import { useCursorPager } from "./use-cursor-pager";

/** Filter state plus cursor pager; changing any filter returns to the first page. */
export function useListState<F extends Record<string, string>>(initial: F) {
  const [filters, setFilters] = useState<F>(initial);
  const pager = useCursorPager();
  const setFilter = (key: keyof F, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    pager.reset();
  };
  /** Filters with empty values removed, ready for the API query. */
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== "")) as Partial<F>;
  return { filters, setFilter, params, pager };
}
