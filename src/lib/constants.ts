export type OnboardingStepKey =
  | "welcome"
  | "questionnaire"
  | "factFinder"
  | "documents"
  | "identity"
  | "reviewSign"
  | "handoff";

export const ONBOARDING_STEPS: { key: OnboardingStepKey; slug: string; label: string }[] = [
  { key: "welcome", slug: "welcome", label: "Welcome" },
  { key: "questionnaire", slug: "questionnaire", label: "Questionnaire" },
  { key: "factFinder", slug: "fact-finder", label: "Fact Finder" },
  { key: "documents", slug: "documents", label: "Document Uploads" },
  { key: "identity", slug: "identity", label: "Identity" },
  { key: "reviewSign", slug: "review-sign", label: "Review & Sign" },
  { key: "handoff", slug: "handoff", label: "Complete" }
];

export type OnboardingTier = "PLANNING" | "SIMPLE";

export interface ChecklistItemSpec {
  docType: string;
  label: string;
  required: boolean;
  note?: string;
}

export function getChecklistForTier(tier: OnboardingTier): ChecklistItemSpec[] {
  const base: ChecklistItemSpec[] = [
    { docType: "brokerage_statements", label: "Recent Brokerage Statements", required: true },
    { docType: "retirement_statements", label: "401(k) / IRA Statements", required: true },
    {
      docType: "bank_statement_or_voided_check",
      label: "Bank Statement or Voided Check",
      required: false,
      note: "Recommended, not required"
    }
  ];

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
