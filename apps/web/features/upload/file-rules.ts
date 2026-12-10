import type { MetaResponse } from "@/lib/api/contract";

/** Defaults from api-specification.md §10.1, replaced by /meta values when reported. */
export const DEFAULT_EXTENSIONS = [".pdf", ".xlsx", ".csv", ".zip"];
export const DEFAULT_MAX_MB = 25;
export const DEFAULT_MAX_FILES = 50;

export type FileCheck = { file: File; error: string | null };

export function uploadRules(meta: MetaResponse | undefined) {
  const extensions = (meta?.supported_extensions?.length ? meta.supported_extensions : DEFAULT_EXTENSIONS).map((e) =>
    (e.startsWith(".") ? e : `.${e}`).toLowerCase(),
  );
  return {
    extensions,
    maxBytes: meta?.max_file_size_bytes ?? DEFAULT_MAX_MB * 1_000_000,
    maxMb: Math.round(((meta?.max_file_size_bytes ?? DEFAULT_MAX_MB * 1_000_000) / 1_000_000) * 10) / 10,
    maxFiles: meta?.max_files_per_upload ?? DEFAULT_MAX_FILES,
  };
}

/** Client-side pre-check only; the server remains the authority on what it accepts. */
export function checkFile(file: File, rules: ReturnType<typeof uploadRules>): string | null {
  const dot = file.name.lastIndexOf(".");
  const ext = dot === -1 ? "" : file.name.slice(dot).toLowerCase();
  if (!rules.extensions.includes(ext)) return `Unsupported type. Use ${rules.extensions.join(", ")}.`;
  if (file.size === 0) return "This file is empty.";
  if (file.size > rules.maxBytes) return `Larger than the ${rules.maxMb} MB limit.`;
  return null;
}
