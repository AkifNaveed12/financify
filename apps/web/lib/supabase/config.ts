/**
 * Supabase Auth is enabled only when both public values are set. These are the project
 * URL and the publishable (anon) key, which are safe in the browser. The service-role
 * key must never be used in this app.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const AUTH_ENABLED = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/** Routes reachable without a session. */
export const PUBLIC_PATHS = ["/", "/sample-report", "/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/auth/callback"];

/** Only allow same-site relative redirects after sign-in. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}
