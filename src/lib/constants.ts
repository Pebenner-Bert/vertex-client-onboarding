import { SECTIONS } from "./sections";

export type OnboardingStepKey = string;

// Steps shown in the progress tracker = the sections in lib/sections.ts.
export const ONBOARDING_STEPS: { key: string; slug: string; label: string }[] = SECTIONS.map((s) => ({
  key: s.key,
  slug: s.slug,
  label: s.label
}));

export type OnboardingTier = "PLANNING" | "SIMPLE";

export interface ChecklistItemSpec {
  docType: string;
  label: string;
  required: boolean;
  note?: string;
}

// Upload slots are defined per section in lib/sections.ts and their rows are created on first upload,
// so new households need no pre-seeded checklist rows.
export function getChecklistForTier(_tier: OnboardingTier): ChecklistItemSpec[] {
  return [];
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
