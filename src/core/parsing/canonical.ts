import type { CanonicalCase, CaseExpectation, CaseStep } from "../types.js";

/** Build ordered CaseStep objects from plain descriptions. */
export function toSteps(descriptions: string[]): CaseStep[] {
  return descriptions.map((description, i) => ({ index: i + 1, description }));
}

/** Build ordered CaseExpectation objects from plain descriptions. */
export function toExpectations(descriptions: string[]): CaseExpectation[] {
  return descriptions.map((description, i) => ({ index: i + 1, description }));
}

let nlCounter = 0;

/** Generate a stable-ish unique case id for sources without an explicit id. */
export function generateCaseId(prefix = "NL"): string {
  nlCounter += 1;
  const stamp = Date.now().toString(36).toUpperCase();
  return `${prefix}-${stamp}-${String(nlCounter).padStart(3, "0")}`;
}

/** A short, filesystem-safe slug derived from a case id, for spec filenames. */
export function caseSlug(c: CanonicalCase): string {
  return (
    c.id
      .trim()
      .replace(/[^\w\u4e00-\u9fa5-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "case"
  );
}
