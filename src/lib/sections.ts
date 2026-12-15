// The intake flow, in order. Edit tags and upload slots here; everything else reads from this file.
// Sources: Confidential Client Questionnaire (pages 1-2) and the New Client Checklist (2026-12-14 forms).

export type Tier = "PLANNING" | "SIMPLE";
export type SectionKind = "welcome" | "demographics" | "accounts" | "slots" | "review" | "complete";

export interface DocSlot {
  docType: string;
  label: string;
  required?: boolean; // required within the section (unless the section is marked Not applicable)
  sensitive?: boolean; // carries full bank/ID numbers: placeholder only while sensitive fields are off (lib/sensitive.ts)
}

export interface SectionDef {
  key: string;
  slug: string;
  label: string;
  kind: SectionKind;
  intro?: string;
  tags?: string[]; // account-type tags for "add account" sections
  slots?: DocSlot[]; // single-file upload slots
  funding?: boolean; // bank section: funding account fields + voided check
  requiredFor: Tier[]; // tiers for which this section must be finished (or marked Not applicable)
  allowNotApplicable?: boolean;
}

export const SECTIONS: SectionDef[] = [
  { key: "welcome", slug: "welcome", label: "Welcome", kind: "welcome", requiredFor: ["PLANNING", "SIMPLE"] },
  {
    key: "personal",
    slug: "personal",
    label: "Demographic Information",
    kind: "demographics",
    intro: "Client and spouse information, children and beneficiaries, as on the Confidential Client Questionnaire.",
    requiredFor: ["PLANNING", "SIMPLE"]
  },
  {
    key: "bank",
    slug: "section/bank",
    label: "Bank Accounts",
    kind: "accounts",
    funding: true,
    intro: "The bank account used to fund your accounts, plus the last three months of bank and money market statements.",
    tags: ["Checking", "Savings", "Money market / CD"],
    slots: [{ docType: "voided_check", label: "Voided check for the funding account", sensitive: true }],
    requiredFor: ["PLANNING", "SIMPLE"],
    allowNotApplicable: true
  },
  {
    key: "retirement",
    slug: "section/retirement",
    label: "Retirement Accounts",
    kind: "accounts",
    intro: "Qualified account statements: IRA, 401(k), Keogh, and the most recent 529 plan or UGMA/UTMA statements.",
    tags: ["Traditional IRA", "Roth IRA", "SEP / SIMPLE IRA", "401(k) / 403(b) / 457", "Keogh", "Pension", "529", "UGMA / UTMA", "HSA"],
    requiredFor: ["PLANNING", "SIMPLE"],
    allowNotApplicable: true
  },
  {
    key: "brokerage",
    slug: "section/brokerage",
    label: "Brokerage / Non-Qualified",
    kind: "accounts",
    intro: "Mutual fund company statements, individual account statements (e.g. deferred annuities) and joint account statements.",
    tags: ["Brokerage (taxable)", "Joint", "Mutual fund company", "Deferred annuity", "Trust account", "Business account"],
    requiredFor: ["PLANNING", "SIMPLE"],
    allowNotApplicable: true
  },
  {
    key: "estate",
    slug: "section/estate",
    label: "Trust, Will & Estate",
    kind: "slots",
    intro: "Current wills, trusts and other legal documents, and the value of titled personal assets.",
    slots: [
      { docType: "wills", label: "Current will(s)" },
      { docType: "trusts", label: "Trust documents" },
      { docType: "other_legal", label: "Other legal documents (e.g. POA, healthcare directive)" },
      { docType: "titled_assets", label: "Value of titled personal assets (cars, boat, jewelry, etc.)" }
    ],
    requiredFor: ["PLANNING"],
    allowNotApplicable: true
  },
  {
    key: "income",
    slug: "section/income",
    label: "Income",
    kind: "slots",
    intro: "Income account statements.",
    slots: [
      { docType: "pay_stubs", label: "Most recent pay stubs" },
      { docType: "social_security", label: "Most recent Social Security benefits statements" },
      { docType: "pension_income", label: "Pension statements" },
      { docType: "annuity_payments", label: "Most recent statements from any annuity payments" }
    ],
    requiredFor: ["PLANNING"],
    allowNotApplicable: true
  },
  {
    key: "liabilities",
    slug: "section/liabilities",
    label: "Liabilities",
    kind: "accounts",
    intro: "Most recent mortgage, credit card, student loan or other debt statements.",
    tags: ["Mortgage", "Credit card", "Student loan", "Other debt"],
    requiredFor: ["PLANNING"],
    allowNotApplicable: true
  },
  {
    key: "insurance",
    slug: "section/insurance",
    label: "Insurance & Benefits",
    kind: "slots",
    intro: "Insurance policies and employee benefits.",
    slots: [
      { docType: "life_insurance", label: "Life insurance policies" },
      { docType: "ltc_insurance", label: "Long-term care policies" },
      { docType: "disability_insurance", label: "Disability policies" },
      { docType: "medical_insurance", label: "Medical policies" },
      { docType: "employee_benefits", label: "Employee benefit statements and booklets" }
    ],
    requiredFor: ["PLANNING"],
    allowNotApplicable: true
  },
  {
    key: "tax",
    slug: "section/tax",
    label: "Tax Returns",
    kind: "slots",
    intro: "Two most recent years of federal income tax returns.",
    slots: [{ docType: "tax_returns_2yr", label: "Federal income tax returns, two most recent years", required: true }],
    requiredFor: ["PLANNING"],
    allowNotApplicable: true
  },
  {
    key: "business",
    slug: "section/business",
    label: "Business (if applicable)",
    kind: "slots",
    intro: "Business-related items, if you own a business.",
    slots: [
      { docType: "business_pl", label: "Current P&L" },
      { docType: "buy_sell", label: "Buy-sell agreements" },
      { docType: "business_insurance", label: "Business insurance policies, statements and illustrations" }
    ],
    requiredFor: ["PLANNING"],
    allowNotApplicable: true
  },
  { key: "reviewConfirm", slug: "review-confirm", label: "Review & Confirm", kind: "review", requiredFor: ["PLANNING", "SIMPLE"] },
  { key: "handoff", slug: "handoff", label: "Complete", kind: "complete", requiredFor: ["PLANNING", "SIMPLE"] }
];

export const ACCOUNT_SECTIONS = SECTIONS.filter((s) => s.kind === "accounts");
export const ALL_SLOTS = SECTIONS.flatMap((s) => (s.slots || []).map((slot) => ({ ...slot, section: s.key })));

export function getSection(key: string): SectionDef | undefined {
  return SECTIONS.find((s) => s.key === key);
}

export function isRequired(section: SectionDef, tier: string): boolean {
  return section.requiredFor.includes(tier === "SIMPLE" ? "SIMPLE" : "PLANNING");
}

export function nextSection(key: string): SectionDef | undefined {
  const i = SECTIONS.findIndex((s) => s.key === key);
  return i >= 0 ? SECTIONS[i + 1] : undefined;
}

export function sectionForTag(tag: string): string | undefined {
  return ACCOUNT_SECTIONS.find((s) => s.tags?.includes(tag))?.key;
}
