import { describe, expect, it } from "vitest";
import { checkFile, uploadRules } from "@/features/upload/file-rules";
import { jobPollInterval } from "@/lib/api/upload";
import { safeNext } from "@/lib/supabase/config";

const file = (name: string, size: number) => new File([new Uint8Array(size)], name);

describe("upload pre-checks", () => {
  const rules = uploadRules(undefined);

  it("accepts supported files within limits", () => {
    expect(checkFile(file("invoices.PDF", 10), rules)).toBeNull();
    expect(checkFile(file("batch.zip", 10), rules)).toBeNull();
  });

  it("rejects unsupported, empty and oversized files", () => {
    expect(checkFile(file("notes.docx", 10), rules)).toMatch(/Unsupported/);
    expect(checkFile(file("empty.csv", 0), rules)).toMatch(/empty/);
    expect(checkFile(file("big.pdf", 26_000_000), rules)).toMatch(/25 MB/);
  });

  it("uses limits reported by /meta", () => {
    const custom = uploadRules({ supported_extensions: ["csv"], max_file_size_bytes: 1_000_000, max_files_per_upload: 3 });
    expect(custom.maxFiles).toBe(3);
    expect(checkFile(file("a.pdf", 10), custom)).toMatch(/Unsupported/);
    expect(checkFile(file("a.csv", 2_000_000), custom)).toMatch(/1 MB/);
  });
});

describe("job polling backoff", () => {
  it("slows down over time", () => {
    expect(jobPollInterval(0)).toBe(2_000);
    expect(jobPollInterval(60_000)).toBe(5_000);
    expect(jobPollInterval(600_000)).toBe(10_000);
  });
});

describe("safeNext", () => {
  it("only allows same-site relative paths", () => {
    expect(safeNext("/findings?status=needs_review")).toBe("/findings?status=needs_review");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });
});
