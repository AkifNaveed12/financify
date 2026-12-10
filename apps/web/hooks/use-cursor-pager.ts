"use client";

import { useCallback, useState } from "react";

/**
 * Cursor pagination (api-specification.md §22.1): the API only gives `next_cursor`,
 * so earlier pages are reached by remembering the cursors already visited.
 */
export function useCursorPager() {
  const [stack, setStack] = useState<(string | null)[]>([null]);
  const cursor = stack[stack.length - 1];
  const pageIndex = stack.length - 1;

  const next = useCallback((nextCursor: string | null | undefined) => {
    if (nextCursor) setStack((s) => [...s, nextCursor]);
  }, []);
  const previous = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const reset = useCallback(() => setStack([null]), []);

  return { cursor, pageIndex, next, previous, reset, hasPrevious: stack.length > 1 };
}
