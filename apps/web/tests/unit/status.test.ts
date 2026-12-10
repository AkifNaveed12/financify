import { describe, expect, it } from "vitest";
import { findingStatus, jobStatus, severity, TERMINAL_JOB_STATUSES } from "@/lib/status";
import { validateBusiness } from "@/features/businesses/create-business-dialog";

describe("status maps", () => {
  it("maps known values to labels and tones", () => {
    expect(jobStatus("completed_with_warnings")).toEqual({ label: "Completed with warnings", tone: "warning" });
    expect(findingStatus("needs_review")?.label).toBe("Needs review");
  });

  it("never renders high severity as danger", () => {
    expect(severity("high")?.tone).toBe("warning");
  });

  it("renders unknown values without crashing", () => {
    expect(jobStatus("brand_new_state")).toEqual({ label: "Brand new state", tone: "neutral" });
    expect(jobStatus(null)).toBeNull();
  });

  it("knows which job statuses stop polling", () => {
    expect(TERMINAL_JOB_STATUSES.has("needs_review")).toBe(true);
    expect(TERMINAL_JOB_STATUSES.has("extracting")).toBe(false);
  });
});

describe("validateBusiness", () => {
  it("requires a name and a 3-letter currency", () => {
    expect(validateBusiness({ name: " " })).toHaveProperty("name");
    expect(validateBusiness({ name: "Acme", currency: "PK" })).toHaveProperty("currency");
    expect(validateBusiness({ name: "Acme", currency: "PKR" })).toEqual({});
  });
});
