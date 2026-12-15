// Demographic details with no dedicated column live under factFinderJson.personal.
// Names, DOB, cell phone, email, home address (formatted) and employer use the existing Client columns.

export interface Address { street: string; city: string; state: string; zip: string }
export const EMPTY_ADDRESS: Address = { street: "", city: "", state: "", zip: "" };

export interface PersonExtra {
  middleName?: string;
  preferredName?: string;
  citizen?: "Y" | "N" | "";
  maritalStatus?: string;
  homeAddress?: Address;
  mailingSameAsHome?: boolean;
  mailingAddress?: Address;
  homePhone?: string;
  workPhone?: string;
  jobTitle?: string;
  workAddress?: Address;
}

export interface ChildRow { name: string; dob: string; maritalStatus: "S" | "M" | ""; citizen: "Y" | "N" | "" }

// ssnEnc is AES-256-GCM ciphertext (lib/crypto) and never leaves the server; pages only get ssnLast4.
export interface BeneficiaryRow {
  id: string;
  fullName: string;
  relationship: string;
  percent: number;
  designation: "primary" | "contingent";
  perStirpes: "Y" | "N" | "";
  ssnEnc?: string;
  ssnLast4?: string;
}

export interface PersonalExtras {
  clients: { PRIMARY?: PersonExtra; SPOUSE?: PersonExtra };
  children: ChildRow[];
  beneficiaries?: BeneficiaryRow[];
}

export const MARITAL_STATUSES = ["Single", "Married", "Domestic partnership", "Divorced", "Separated", "Widowed"];
export const MAX_CHILDREN = 4;
export const MAX_BENEFICIARIES = 5;

export function readJson(json: string): Record<string, unknown> {
  try {
    const v = JSON.parse(json || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function readPersonal(factFinderJson: string): PersonalExtras {
  const j = readJson(factFinderJson);
  const p = (j.personal && typeof j.personal === "object" ? j.personal : {}) as Partial<PersonalExtras>;
  return {
    clients: p.clients ?? {},
    children: Array.isArray(p.children) ? p.children : [],
    beneficiaries: Array.isArray(p.beneficiaries) ? p.beneficiaries : undefined
  };
}

export function readNotApplicable(factFinderJson: string): Record<string, boolean> {
  const j = readJson(factFinderJson);
  return j.notApplicable && typeof j.notApplicable === "object" ? (j.notApplicable as Record<string, boolean>) : {};
}

export function formatAddress(a?: Address): string {
  if (!a) return "";
  return [a.street, [a.city, a.state].filter(Boolean).join(", "), a.zip].filter(Boolean).join(" ").trim();
}

// Primary and contingent percentages must each total 100 when present.
export function beneficiaryPercentErrors(rows: { percent: number; designation: string }[]): string[] {
  const errs: string[] = [];
  for (const d of ["primary", "contingent"]) {
    const set = rows.filter((r) => r.designation === d);
    if (set.length === 0) continue;
    const total = Math.round(set.reduce((s, r) => s + (Number(r.percent) || 0), 0) * 100) / 100;
    if (total !== 100) errs.push(`${d === "primary" ? "Primary" : "Contingent"} beneficiary percentages total ${total}%, not 100%.`);
  }
  return errs;
}
