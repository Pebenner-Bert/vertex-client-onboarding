import { SECTIONS } from "./sections";
import { buildStatements, buildFundingAccounts, type FundingAccountView } from "./accounts";
import { readPersonal, formatAddress } from "./personal";
import { computeSteps, type ProgressInput } from "./progress";
import { maskSsnLast4 } from "./ssn";
import { sensitiveFieldsEnabled, PLACEHOLDER_SSN, PLACEHOLDER_ROUTING, PLACEHOLDER_ACCOUNT } from "./sensitive";

// One masked, display-safe view of a household for the review page, the signed PDF, the staff view and
// the eMoney export. It never contains a full SSN, routing number or account number.
export interface HouseholdSummary {
  clients: {
    role: string; name: string; preferredName: string; dob: string; citizen: string; maritalStatus: string;
    homeAddress: string; mailingAddress: string; homePhone: string; workPhone: string; cellPhone: string; email: string;
    employer: string; jobTitle: string; workAddress: string; ssnMasked: string | null;
  }[];
  children: { name: string; dob: string; maritalStatus: string; citizen: string }[];
  beneficiaries: { fullName: string; relationship: string; percent: number; designation: string; perStirpes: string; ssnMasked: string | null }[];
  funding: FundingAccountView[];
  sections: {
    key: string; label: string; required: boolean; complete: boolean; notApplicable: boolean;
    statements: { nickname: string; tags: string[]; fileName: string | null; storageRef: string | null }[];
    documents: { docType: string; label: string; fileName: string | null }[];
  }[];
}

type SummaryInput = Omit<ProgressInput, "documents"> & {
  documents: (ProgressInput["documents"][number] & { fileName: string | null; storageRef: string | null; uploadedAt: Date | null })[];
};

export function buildSummary(h: SummaryInput): HouseholdSummary {
  // Demo: stored last-4 values are never shown; every SSN / bank number is the EXAMPLE placeholder.
  const on = sensitiveFieldsEnabled();
  const ssn = (last4: string | null | undefined) => (on ? maskSsnLast4(last4) : PLACEHOLDER_SSN + " (demo placeholder)");
  const p = readPersonal(h.factFinderJson);
  const steps = computeSteps(h);
  const statements = buildStatements(h.accounts, h.documents);
  return {
    clients: h.clients.map((c) => {
      const x = p.clients[c.role === "PRIMARY" ? "PRIMARY" : "SPOUSE"] || {};
      return {
        role: c.role === "PRIMARY" ? "Client" : "Spouse",
        name: [c.firstName, x.middleName, c.lastName].filter(Boolean).join(" "),
        preferredName: x.preferredName || "",
        dob: c.dob || "",
        citizen: x.citizen || "",
        maritalStatus: x.maritalStatus || "",
        homeAddress: formatAddress(x.homeAddress) || c.address || "",
        mailingAddress: x.mailingSameAsHome === false ? formatAddress(x.mailingAddress) : "Same as home",
        homePhone: x.homePhone || "",
        workPhone: x.workPhone || "",
        cellPhone: c.phone || "",
        email: c.email || "",
        employer: c.employer || "",
        jobTitle: x.jobTitle || "",
        workAddress: formatAddress(x.workAddress),
        ssnMasked: ssn(c.ssnLast4)
      };
    }),
    children: p.children,
    beneficiaries: (p.beneficiaries || []).map((b) => ({
      fullName: b.fullName, relationship: b.relationship, percent: b.percent, designation: b.designation, perStirpes: b.perStirpes, ssnMasked: ssn(b.ssnLast4)
    })),
    funding: buildFundingAccounts(h.accounts, on).map((f) => (on ? f : { ...f, routingMasked: PLACEHOLDER_ROUTING + " (demo placeholder)", accountMasked: PLACEHOLDER_ACCOUNT + " (demo placeholder)" })),
    sections: SECTIONS.filter((s) => s.kind === "accounts" || s.kind === "slots").map((s) => {
      const st = steps.find((x) => x.key === s.key)!;
      return {
        key: s.key,
        label: s.label,
        required: st.required,
        complete: st.complete,
        notApplicable: st.notApplicable,
        statements: statements.filter((x) => x.section === s.key).map((x) => ({ nickname: x.nickname, tags: x.tags, fileName: x.fileName, storageRef: x.storageRef })),
        documents: (s.slots || []).map((slot) => {
          const d = h.documents.find((doc) => doc.docType === slot.docType && doc.status !== "missing");
          return { docType: slot.docType, label: slot.label, fileName: d?.fileName || null };
        })
      };
    })
  };
}

export function summaryLines(s: HouseholdSummary): string[] {
  const lines: string[] = [];
  for (const c of s.clients) {
    lines.push(c.role + ": " + c.name + (c.preferredName ? " (" + c.preferredName + ")" : "") + " | DOB " + (c.dob || "-") + " | SSN " + (c.ssnMasked || "not provided") + " | US citizen " + (c.citizen || "-") + " | " + (c.maritalStatus || "-"));
    lines.push("  Home: " + (c.homeAddress || "-") + " | Mailing: " + (c.mailingAddress || "-"));
    lines.push("  Phones H/W/C: " + [c.homePhone, c.workPhone, c.cellPhone].map((x) => x || "-").join(" / ") + " | " + (c.email || "-"));
    lines.push("  Employer: " + (c.employer || "-") + ", " + (c.jobTitle || "-") + " | Work: " + (c.workAddress || "-"));
  }
  s.children.forEach((k, i) => lines.push("Child " + (i + 1) + ": " + k.name + " | DOB " + (k.dob || "-") + " | " + (k.maritalStatus || "-") + " | US citizen " + (k.citizen || "-")));
  s.beneficiaries.forEach((b) => lines.push("Beneficiary: " + b.fullName + " (" + b.relationship + ") " + b.percent + "% " + b.designation + " | per stirpes " + (b.perStirpes || "-") + " | SSN " + (b.ssnMasked || "not provided")));
  s.funding.forEach((f, i) => lines.push("Funding account " + (i + 1) + ": " + f.bankName + " | " + f.namesOnAccount + " | " + (f.kind || "-") + " | routing " + (f.routingMasked || "-") + " | account " + (f.accountMasked || "-")));
  for (const sec of s.sections) {
    if (sec.notApplicable) {
      lines.push(sec.label + ": not applicable");
      continue;
    }
    const docs = sec.documents.filter((d) => d.fileName);
    lines.push(sec.label + ": " + sec.statements.length + " statement(s), " + docs.length + " document(s)" + (sec.complete ? "" : sec.required ? " - INCOMPLETE" : ""));
    sec.statements.forEach((st) => lines.push("  - " + (st.nickname || "Account") + ": " + st.tags.join(", ") + " (" + st.fileName + ")"));
    docs.forEach((d) => lines.push("  - " + d.label + " (" + d.fileName + ")"));
  }
  return lines;
}
