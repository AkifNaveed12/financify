"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/api/errors";

/** Fetches a short-lived signed URL on click, so links never go stale in the page. */
export function DownloadSource({ documentId }: { documentId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = async () => {
    setPending(true);
    setError(null);
    try {
      const link = await api.documentDownload(documentId);
      window.open(link.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="secondary" onClick={open} loading={pending}>
        <Download aria-hidden />
        Original file
      </Button>
      {error ? <p role="alert" className="text-caption text-danger-700">{error}</p> : null}
    </div>
  );
}
