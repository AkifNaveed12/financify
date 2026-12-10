"use client";

import { RotateCw } from "lucide-react";
import { DefinitionList } from "@/components/data/definition-list";
import { Identifier } from "@/components/data/identifier";
import { StatusBadge } from "@/components/data/status-badge";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiBaseUrl } from "@/lib/api/client";
import { formatBytes } from "@/lib/format/bytes";
import type { StatusView } from "@/lib/status";
import { useHealth, useMeta, useReady } from "./queries";

const ok = (value: string | undefined): StatusView =>
  value === "ok" || value === "ready" || value === "healthy"
    ? { label: value === "ok" ? "OK" : value[0].toUpperCase() + value.slice(1), tone: "success" }
    : { label: value ? value.replace(/_/g, " ") : "Unknown", tone: value ? "warning" : "neutral" };

const capability = (value: boolean | undefined): StatusView =>
  value === undefined ? { label: "Not reported", tone: "neutral" } : value ? { label: "Enabled", tone: "success" } : { label: "Not enabled", tone: "neutral" };

function Loading() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-2/3" />
    </div>
  );
}

export function SettingsScreen() {
  const health = useHealth();
  const ready = useReady();
  const meta = useMeta();
  const refresh = () => Promise.all([health.refetch(), ready.refetch(), meta.refetch()]);
  const m = meta.data;

  return (
    <>
      <PageHeader
        title="Settings"
        description="Connection to the Financeify API and the capabilities it reports."
        actions={
          <Button variant="secondary" onClick={refresh} loading={health.isFetching || ready.isFetching || meta.isFetching}>
            <RotateCw aria-hidden />
            Check again
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="API connection" description="From NEXT_PUBLIC_API_BASE_URL">
          {health.isPending ? (
            <Loading />
          ) : health.error ? (
            <ErrorState error={health.error} className="py-6" />
          ) : (
            <DefinitionList
              columns={1}
              items={[
                { label: "Endpoint", value: <Identifier value={apiBaseUrl()} /> },
                { label: "Status", value: <StatusBadge view={ok(health.data.status)} /> },
                { label: "Service", value: health.data.service },
                { label: "Version", value: <Identifier value={health.data.version} /> },
              ]}
            />
          )}
        </Section>

        <Section title="Dependencies" description="Readiness of services the API relies on">
          {ready.isPending ? (
            <Loading />
          ) : ready.error ? (
            <ErrorState error={ready.error} className="py-6" />
          ) : (
            <DefinitionList
              columns={1}
              items={[
                { label: "Overall", value: <StatusBadge view={ok(ready.data.status)} /> },
                ...Object.entries(ready.data.checks ?? {}).map(([name, value]) => ({
                  label: name.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
                  value: <StatusBadge view={ok(value)} />,
                })),
              ]}
            />
          )}
        </Section>

        <Section title="Upload limits" description="Reported by GET /api/v1/meta" className="lg:col-span-1">
          {meta.isPending ? (
            <Loading />
          ) : meta.error ? (
            <ErrorState error={meta.error} className="py-6" />
          ) : (
            <DefinitionList
              columns={1}
              items={[
                { label: "API version", value: m?.api_version ? <Identifier value={m.api_version} /> : null },
                { label: "Supported file types", value: m?.supported_extensions?.length ? m.supported_extensions.join(", ") : null },
                { label: "Maximum file size", value: formatBytes(m?.max_file_size_bytes) },
                { label: "Processing", value: m?.processing ? m.processing.replace(/^\w/, (c) => c.toUpperCase()) : null },
                { label: "Mode", value: m?.mode ?? null },
                { label: "Maximum files per upload", value: m?.max_files_per_upload ?? null },
                { label: "Supported currencies", value: m?.supported_currencies?.length ? m.supported_currencies.join(", ") : null },
              ]}
            />
          )}
        </Section>

        <Section title="Capabilities" description="Features are shown only when the API enables them">
          {meta.isPending ? (
            <Loading />
          ) : meta.error ? (
            <ErrorState error={meta.error} className="py-6" />
          ) : (
            <DefinitionList
              columns={1}
              items={[
                { label: "Background processing", value: <StatusBadge view={capability(m?.capabilities?.async_processing)} icon={false} /> },
                { label: "Regulatory source retrieval", value: <StatusBadge view={capability(m?.capabilities?.rag)} icon={false} /> },
                { label: "PDF export", value: <StatusBadge view={capability(m?.capabilities?.pdf_export)} icon={false} /> },
                { label: "Urdu explanations", value: <StatusBadge view={capability(m?.capabilities?.urdu_explanations)} icon={false} /> },
                { label: "AI explanations", value: <StatusBadge view={capability(m?.capabilities?.llm_explanations)} icon={false} /> },
                { label: "Statistical anomaly model", value: <StatusBadge view={capability(m?.capabilities?.statistical_anomalies)} icon={false} /> },
              ]}
            />
          )}
        </Section>
      </div>
    </>
  );
}
