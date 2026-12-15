import { prisma } from "./prisma";
import { ALL_SLOTS, sectionForTag } from "./sections";

// Statement accounts: one Account row (accountType = JSON {section, tags}, accountName = nickname) plus one
// Document row with the statement, linked by docType "account_statement:<accountId>".
// Funding bank accounts: Account rows with isFundingAccount = true, using the existing encrypted
// accountNumberEncrypted / routingNumberEncrypted columns (last 4 kept in clear). No schema change.
export const STATEMENT_DOC_PREFIX = "account_statement:";

export function isStatementDoc(d: { docType: string }): boolean {
  return d.docType.startsWith(STATEMENT_DOC_PREFIX);
}

export function isSlotDoc(d: { docType: string }): boolean {
  return ALL_SLOTS.some((s) => s.docType === d.docType);
}

// Older checklist rows (e.g. brokerage_statements) that no section uses any more are ignored everywhere.
export function isChecklistDoc(d: { docType: string }): boolean {
  return isSlotDoc(d);
}

export function parseAccountMeta(accountType: string): { section: string; tags: string[] } {
  try {
    const v = JSON.parse(accountType);
    if (Array.isArray(v)) {
      const tags = v.filter((t) => typeof t === "string");
      return { section: sectionForTag(tags[0] || "") || "brokerage", tags };
    }
    if (v && typeof v === "object") {
      const tags = Array.isArray(v.tags) ? v.tags.filter((t: unknown) => typeof t === "string") : [];
      return { section: typeof v.section === "string" ? v.section : sectionForTag(tags[0] || "") || "brokerage", tags };
    }
  } catch {
    /* legacy plain string */
  }
  return { section: "", tags: [] };
}

export function parseTags(accountType: string): string[] {
  return parseAccountMeta(accountType).tags;
}

export interface AccountStatement {
  accountId: string;
  section: string;
  nickname: string;
  tags: string[];
  fileName: string | null;
  storageRef: string | null;
  uploadedAt: string | null;
}

type AccountLike = { id: string; accountType: string; accountName: string };
type DocLike = { docType: string; status: string; fileName: string | null; storageRef: string | null; uploadedAt: Date | null };

export function buildStatements(accounts: AccountLike[], documents: DocLike[]): AccountStatement[] {
  const out: AccountStatement[] = [];
  for (const a of accounts) {
    const doc = documents.find((d) => d.docType === STATEMENT_DOC_PREFIX + a.id && d.status !== "missing");
    if (!doc) continue; // funding accounts and legacy seeded accounts have no statement
    const meta = parseAccountMeta(a.accountType);
    out.push({
      accountId: a.id,
      section: meta.section,
      nickname: a.accountName,
      tags: meta.tags,
      fileName: doc.fileName,
      storageRef: doc.storageRef,
      uploadedAt: doc.uploadedAt ? doc.uploadedAt.toISOString() : null
    });
  }
  return out;
}

export async function getStatements(householdId: string): Promise<AccountStatement[]> {
  const [accounts, documents] = await Promise.all([
    prisma.account.findMany({ where: { householdId } }),
    prisma.document.findMany({ where: { householdId } })
  ]);
  return buildStatements(accounts, documents);
}

export interface FundingAccountView {
  id: string;
  bankName: string;
  namesOnAccount: string;
  kind: "checking" | "savings" | "";
  routingMasked: string | null;
  accountMasked: string | null;
}

export function fundingKind(accountType: string): "checking" | "savings" | "" {
  if (accountType === "FUNDING:savings") return "savings";
  if (accountType === "FUNDING:checking" || accountType === "BANK") return "checking";
  return "";
}

// Only masked values ever leave the server.
// When sensitive fields are off (demo), stored last-4 values are not shown at all; the UI shows placeholders.
export function buildFundingAccounts(
  accounts: { id: string; isFundingAccount: boolean; accountType: string; institution: string; accountName: string; routingNumberLast4: string | null; accountNumberLast4: string | null }[],
  showLast4 = true
): FundingAccountView[] {
  return accounts
    .filter((a) => a.isFundingAccount)
    .slice(0, 2)
    .map((a) => ({
      id: a.id,
      bankName: a.institution,
      namesOnAccount: a.accountName,
      kind: fundingKind(a.accountType),
      routingMasked: showLast4 && a.routingNumberLast4 ? `•••••${a.routingNumberLast4}` : null,
      accountMasked: showLast4 && a.accountNumberLast4 ? `••••${a.accountNumberLast4}` : null
    }));
}
