"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { setAccessTokenProvider } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import { getSupabase } from "@/lib/supabase/client";

// Registered at module load so the very first query already carries the token.
setAccessTokenProvider(async () => {
  const supabase = getSupabase();
  return supabase ? ((await supabase.auth.getSession()).data.session?.access_token ?? null) : null;
});

function isUnauthenticated(error: unknown) {
  return isApiError(error) && error.status === 401;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            // Retry once for transport failures and 5xx only; never for 4xx.
            retry: (count, error) => count < 1 && isApiError(error) && (error.kind !== "http" || error.status >= 500),
          },
          mutations: { retry: false },
        },
      }),
  );

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        client.clear();
        router.replace("/sign-in");
      }
    });
    // An expired or revoked session shows up as a 401 from the API.
    const unsubscribe = client.getQueryCache().subscribe((e) => {
      if (e.type === "updated" && isUnauthenticated(e.query.state.error)) {
        router.replace(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
      }
    });
    return () => {
      data.subscription.unsubscribe();
      unsubscribe();
    };
  }, [client, router]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
