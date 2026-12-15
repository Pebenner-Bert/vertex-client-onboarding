export type OnboardingStepKey =
  | "welcome"
  | "factFinder"
  | "documents"
  | "identity"
  | "reviewSign"
  | "handoff";

export const ONBOARDING_STEPS: { key: OnboardingStepKey; slug: string; label: string }[] = [
  { key: "welcome", slug: "welcome", label: "Welcome" },
  { key: "factFinder", slug: "fact-finder", label: "Fact Finder" },
  { key: "documents", slug: "documents", label: "Document Uploads" },
  { key: "identity", slug: "identity", label: "Identity" },
  { key: "reviewSign", slug: "review-sign", label: "Review & Sign" },
  { key: "handoff", slug: "handoff", label: "Complete" }
];

// Count completed steps among the CURRENT step list only. Older rows (e.g. the removed
// "questionnaire" step) may still exist in the database and must not affect progress.
export function countCompletedSteps(progress: { step: string; status: string }[]): number {
  const keys = new Set<string>(ONBOARDING_STEPS.map((s) => s.key));
  return progress.filter((p) => keys.has(p.step) && p.status === "complete").length;
}

export function progressPercent(progress: { step: string; status: string }[]): number {
  return Math.round((countCompletedSteps(progress) / ONBOARDING_STEPS.length) * 100);
}

export type OnboardingTier = "PLANNING" | "SIMPLE";

export interface ChecklistItemSpec {
  docType: string;
  label: string;
  required: boolean;
  note?: string;
}

export function getChecklistForTier(tier: OnboardingTier): ChecklistItemSpec[] {
  // Brokerage, retirement and bank statements are collected per account in the Fact Finder
  // (statement upload + account-type tags), so they are not requested again here.
  const base: ChecklistItemSpec[] = [];

  if (tier === "SIMPLE") {
    return base;
  }

  return [
    ...base,
    { docType: "pay_stubs", label: "Recent Pay Stubs", required: true },
    { docType: "tax_returns_2yr", label: "Last Two Years of Tax Returns", required: true },
    { docType: "insurance_declarations", label: "Insurance Declaration Pages", required: false },
    { docType: "estate_documents", label: "Estate Documents (Will / Trust / POA)", required: false }
  ];
}

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE !== "false";
}

export function getRetentionUntil(fromDate: Date = new Date()): Date {
  const years = Number(process.env.RETENTION_YEARS || "5");
  const d = new Date(fromDate);
  d.setUTCFullYear(d.getUTCFullYear() + (Number.isFinite(years) && years > 0 ? years : 5));
  return d;
}
