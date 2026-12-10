"use client";

import { LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getSupabase } from "@/lib/supabase/client";

/** Signed-in email and sign out. Renders nothing when auth isn't configured. */
export function UserMenu() {
  const supabase = getSupabase();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, [supabase]);

  if (!supabase) return null;
  return (
    <div className="flex items-center gap-2">
      {email ? <span className="hidden max-w-48 truncate text-label text-ink-muted xl:inline" title={email}>{email}</span> : null}
      <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={() => supabase.auth.signOut()}>
        <LogOut aria-hidden />
      </Button>
    </div>
  );
}
