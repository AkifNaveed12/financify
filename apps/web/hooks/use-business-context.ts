"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

const PARAM = "business";

/**
 * Selected business lives in the URL (?business=<id>) so it survives refresh and links.
 * Query keys include it, so switching refetches every business-scoped list (design.md §7.4).
 */
export function useBusinessContext() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const businessId = searchParams.get(PARAM) || undefined;

  const setBusinessId = useCallback(
    (id: string | undefined) => {
      const params = new URLSearchParams(searchParams.toString());
      if (id) params.set(PARAM, id);
      else params.delete(PARAM);
      params.delete("cursor");
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams],
  );

  /** Append the current business to an in-app link. */
  const withBusiness = useCallback(
    (href: string) => {
      if (!businessId) return href;
      const sep = href.includes("?") ? "&" : "?";
      return `${href}${sep}${PARAM}=${encodeURIComponent(businessId)}`;
    },
    [businessId],
  );

  return { businessId, setBusinessId, withBusiness };
}
