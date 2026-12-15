import { SECTIONS, isRequired, type SectionDef } from "./sections";
import { STATEMENT_DOC_PREFIX, parseAccountMeta, buildFundingAccounts } from "./accounts";
import { sensitiveFieldsEnabled } from "./sensitive";
import { readPersonal, readNotApplicable, beneficiaryPercentErrors, formatAddress } from "./personal";

// Progress is computed from what is actually on file (no stored step flags), so it can never claim
// "100% complete" with required items missing. Read-only: no database writes.
export interface ProgressInput {
  tier: string;
  factFinderJson: string;
  handoffCompletedAt: Date | null;
  clients: { role: string; firstName: string; lastName: string; dob: string | null; phone: string | null; email: string | null; address: string | null; ssnLast4: string | null; employer: string | null }[];
  documents: { docType: string; status: string }[];
  accounts: { id: string; accountType: string; accountName: string; isFundingAccount: boolean; institution: string; routingNumberLast4: string | null; accountNumberLast4: string | null }[];
  stepProgress: { step: string; status: string }[];
}

export function personalMissing(h: Pick<ProgressInput, "factFinderJson" | "clients">): string[] {
  const missing: string[] = [];
  const p = readPersonal(h.factFinderJson);
  const primary = h.clients.find((c) => c.role === "PRIMARY");
  const spouse = h.clients.find((c) => c.role !== "PRIMARY");
  if (!primary) return ["Primary client"];
  for (const c of [primary, spouse].filter(Boolean) as ProgressInput["clients"]) {
    const who = c.role === "PRIMARY" ? "Client" : "Spouse";
    const x = p.clients[c.role === "PRIMARY" ? "PRIMARY" : "SPOUSE"] || {};
    if (!c.firstName || !c.lastName) missing.push(`${who}: full name`);
    if (!c.dob) missing.push(`${who}: date of birth`);
    if (sensitiveFieldsEnabled() && !c.ssnLast4) missing.push(`${who}: SSN`); // demo: SSN is a placeholder, never required
    if (!x.citizen) missing.push(`${who}: US citizen`);
    if (!x.maritalStatus) missing.push(`${who}: marital status`);
    if (!formatAddress(x.homeAddress) && !c.address) missing.push(`${who}: home address`);
    if (!c.email) missing.push(`${who}: email`);
    if (!c.phone && !x.homePhone && !x.workPhone) missing.push(`${who}: a phone number`);
  }
  const bens = p.beneficiaries || [];
  missing.push(...beneficiaryPercentErrors(bens));
  return missing;
}

function slotDone(h: ProgressInput, docType: string): boolean {
  return h.documents.some((d) => d.docType === docType && (d.status === "uploaded" || d.status === "accepted"));
}

export function sectionComplete(h: ProgressInput, s: SectionDef, done: Record<string, boolean>): boolean {
  const na = readNotApplicable(h.factFinderJson);
  if (s.allowNotApplicable && na[s.key]) return true;
  switch (s.kind) {
    case "welcome":
      return true;
    case "demographics":
      return personalMissing(h).length === 0;
    case "accounts": {
      const statements = h.accounts.filter(
        (a) =>
          h.documents.some((d) => d.docType === STATEMENT_DOC_PREFIX + a.id && d.status !== "missing") &&
          parseAccountMeta(a.accountType).section === s.key
      ).length;
      if (statements === 0) return false;
      if (s.funding) {
        // Demo: routing/account numbers and the voided check are placeholders, so only the bank name,
        // names on account and type are required. With sensitive fields on, the numbers are required too.
        const on = sensitiveFieldsEnabled();
        const funding = buildFundingAccounts(h.accounts, on).some((f) => f.bankName && f.namesOnAccount && (!on || (f.routingMasked && f.accountMasked)));
        const slotsOk = (s.slots || []).filter((x) => x.required && (on || !x.sensitive)).every((x) => slotDone(h, x.docType));
        return funding && slotsOk;
      }
      return true;
    }
    case "slots": {
      const slots = s.slots || [];
      const any = slots.some((x) => slotDone(h, x.docType));
      return any && slots.filter((x) => x.required).every((x) => slotDone(h, x.docType));
    }
    case "review": {
      const confirmed = h.stepProgress.some((p) => p.step === "reviewConfirm" && p.status === "complete");
      const before = SECTIONS.slice(0, SECTIONS.findIndex((x) => x.key === "reviewConfirm"));
      return confirmed && before.every((x) => !isRequired(x, h.tier) || done[x.key]);
    }
    case "complete":
      return Boolean(done.reviewConfirm) && Boolean(h.handoffCompletedAt);
  }
}

export interface StepView {
  key: string;
  slug: string;
  label: string;
  required: boolean;
  complete: boolean;
  notApplicable: boolean;
}

export function computeSteps(h: ProgressInput): StepView[] {
  const done: Record<string, boolean> = {};
  const na = readNotApplicable(h.factFinderJson);
  const out: StepView[] = [];
  for (const s of SECTIONS) {
    done[s.key] = sectionComplete(h, s, done);
    out.push({ key: s.key, slug: s.slug, label: s.label, required: isRequired(s, h.tier), complete: done[s.key], notApplicable: Boolean(s.allowNotApplicable && na[s.key]) });
  }
  return out;
}

export function computePercent(h: ProgressInput): number {
  const req = computeSteps(h).filter((s) => s.required);
  return Math.round((req.filter((s) => s.complete).length / req.length) * 100);
}
