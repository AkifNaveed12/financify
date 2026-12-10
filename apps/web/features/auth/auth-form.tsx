"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabase } from "@/lib/supabase/client";
import { safeNext } from "@/lib/supabase/config";

type Mode = "sign-in" | "sign-up" | "forgot" | "reset";

const COPY: Record<Mode, { title: string; description: string; submit: string }> = {
  "sign-in": { title: "Sign in", description: "Use your work email and password.", submit: "Sign in" },
  "sign-up": { title: "Create your account", description: "You'll confirm your email before signing in.", submit: "Create account" },
  forgot: { title: "Reset your password", description: "We'll email you a link to choose a new password.", submit: "Send reset link" },
  reset: { title: "Choose a new password", description: "Use at least 8 characters.", submit: "Update password" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(sp.get("error") ? "The sign-in link is invalid or has expired." : null);
  const [notice, setNotice] = useState<string | null>(null);
  const supabase = getSupabase();
  const copy = COPY[mode];
  const needsEmail = mode !== "reset";
  const needsPassword = mode !== "forgot";

  if (!supabase) {
    return (
      <InlineAlert tone="info" title="Sign-in isn't configured">
        Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to enable accounts. Without them the workspace runs without sign-in.{" "}
        <Link href="/dashboard" className="font-semibold underline">
          Open the workspace
        </Link>
      </InlineAlert>
    );
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (needsPassword && mode !== "sign-in" && password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }
    setPending(true);
    setError(null);
    const callback = `${window.location.origin}/auth/callback`;
    const result =
      mode === "sign-in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : mode === "sign-up"
          ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${callback}?next=${encodeURIComponent(next)}` } })
          : mode === "forgot"
            ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${callback}?next=/reset-password` })
            : await supabase.auth.updateUser({ password });
    setPending(false);
    if (result.error) {
      const e = result.error as { code?: string; status?: number; message: string };
      // Only a credentials failure gets the generic text; confirmation and rate limits must be visible.
      if (e.status === 429 || e.code === "over_email_send_rate_limit" || e.code === "over_request_rate_limit")
        setError("Too many attempts right now. Wait a minute and try again.");
      else if (e.code === "email_not_confirmed") setError("Confirm your email first: open the link we sent you, then sign in.");
      else setError(mode === "sign-in" && e.code === "invalid_credentials" ? "Email or password is incorrect." : e.message);
      return;
    }
    const session = "session" in result.data ? result.data.session : null;
    if (mode === "sign-up" && session) {
      router.replace(next); // email confirmation is off: the account is ready
      router.refresh();
    } else if (mode === "sign-up") setNotice("Check your inbox to confirm your email, then sign in.");
    else if (mode === "forgot") setNotice("If an account exists for that email, a reset link is on its way.");
    else {
      router.replace(mode === "reset" ? "/dashboard" : next);
      router.refresh();
    }
  };

  return (
    <>
      <h1 className="text-h2 font-semibold text-ink">{copy.title}</h1>
      <p className="mt-1 text-body text-ink-muted">{copy.description}</p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        {error ? <InlineAlert tone="danger" title={error} /> : null}
        {notice ? <InlineAlert tone="success" title={notice} /> : null}
        {needsEmail ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
        ) : null}
        {needsPassword ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</Label>
              {mode === "sign-in" ? (
                <Link href="/forgot-password" className="text-label text-brand-700 hover:underline">
                  Forgot password?
                </Link>
              ) : null}
            </div>
            <Input id="password" name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={mode === "sign-in" ? undefined : 8} />
          </div>
        ) : null}
        <Button type="submit" loading={pending} className="mt-2 w-full">
          {copy.submit}
        </Button>
      </form>
      <p className="mt-6 text-center text-label text-ink-muted">
        {mode === "sign-in" ? (
          <>
            New to Financeify?{" "}
            <Link href="/sign-up" className="font-medium text-brand-700 hover:underline">
              Create an account
            </Link>
          </>
        ) : (
          <Link href="/sign-in" className="font-medium text-brand-700 hover:underline">
            Back to sign in
          </Link>
        )}
      </p>
    </>
  );
}
