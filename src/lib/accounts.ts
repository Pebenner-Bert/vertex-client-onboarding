import { prisma } from "./prisma";

// Each account = one Account row (tags JSON in accountType, nickname in accountName) plus one Document row
// holding its statement, linked by docType "account_statement:<accountId>". No schema change: the old
// institution / balance / account-number / routing columns stay in the table but are no longer written or shown.
export const STATEMENT_DOC_PREFIX = "account_statement:";

// Legacy checklist items that an uploaded account statement now covers, so clients aren't asked twice.
// Rows for these may still exist in the database from earlier seeds; they are hidden and never required.
export const STATEMENT_COVERED_DOC_TYPES = ["brokerage_statements", "retirement_statements", "bank_statement_or_voided_check"];

export function isStatementDoc(d: { docType: string }): boolean {
  return d.docType.startsWith(STATEMENT_DOC_PREFIX);
}

export function isChecklistDoc(d: { docType: string }): boolean {
  return !isStatementDoc(d) && !STATEMENT_COVERED_DOC_TYPES.includes(d.docType);
}

export function parseTags(accountType: string): string[] {
  try {
    const v = JSON.parse(accountType);
    return Array.isArray(v) ? v.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export interface AccountStatement {
  accountId: string;
  nickname: string;
  tags: string[];
  fileName: string | null;
  storageRef: string | null;
  uploadedAt: string | null;
}

export function buildStatements(
  accounts: { id: string; accountType: string; accountName: string }[],
  documents: { docType: string; status: string; fileName: string | null; storageRef: string | null; uploadedAt: Date | null }[]
): AccountStatement[] {
  const out: AccountStatement[] = [];
  for (const a of accounts) {
    const doc = documents.find((d) => d.docType === STATEMENT_DOC_PREFIX + a.id && d.status !== "missing");
    if (!doc) continue; // legacy seeded accounts without a statement are not shown
    out.push({
      accountId: a.id,
      nickname: a.accountName,
      tags: parseTags(a.accountType),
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

// Documents step is complete when every required checklist item is uploaded AND at least one account
// statement exists. Statements count toward the documents step, so nothing is requested twice.
export async function recomputeDocumentsStep(householdId: string): Promise<boolean> {
  const docs = await prisma.document.findMany({ where: { householdId } });
  const requiredDone = docs
    .filter((d) => isChecklistDoc(d) && d.required)
    .every((d) => d.status === "uploaded" || d.status === "accepted");
  const statementCount = docs.filter((d) => isStatementDoc(d) && d.status !== "missing").length;
  const done = requiredDone && statementCount > 0;
  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId, step: "documents" } },
    update: { status: done ? "complete" : "in_progress", completedAt: done ? new Date() : null },
    create: { householdId, step: "documents", status: done ? "complete" : "in_progress", completedAt: done ? new Date() : null }
  });
  return done;
}
