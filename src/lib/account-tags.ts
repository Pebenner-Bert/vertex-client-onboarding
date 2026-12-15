// Account-type tags clients pick for each uploaded statement.
// Edit this list to add, remove or rename tags. Stored values are the labels themselves.
export const ACCOUNT_TAGS = [
  "Checking",
  "Savings",
  "Money market / CD",
  "Brokerage (taxable)",
  "Traditional IRA",
  "Roth IRA",
  "SEP / SIMPLE IRA",
  "401(k) / 403(b) / 457",
  "Pension",
  "HSA",
  "529",
  "Annuity",
  "Life insurance (cash value)",
  "Trust account",
  "Business account",
  "Mortgage / loan",
  "Credit card",
  "Other"
] as const;

export type AccountTag = (typeof ACCOUNT_TAGS)[number];

export function isAccountTag(value: string): value is AccountTag {
  return (ACCOUNT_TAGS as readonly string[]).includes(value);
}
