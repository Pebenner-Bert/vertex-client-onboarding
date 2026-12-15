import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryptField } from "@/lib/crypto";
import { isDemoMode } from "@/lib/constants";
import { writeAuditEvent } from "@/lib/audit";
import { buildFundingAccounts } from "@/lib/accounts";
import { sensitiveFieldsEnabled, SENSITIVE_DISABLED_ERROR } from "@/lib/sensitive";

const str = (v: unknown, max = 100) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function validRouting(d: string): boolean {
  if (!/^\d{9}$/.test(d)) return false;
  if (isDemoMode()) return true; // demo accepts the example 000000000
  const n = d.split("").map(Number);
  return (3 * (n[0] + n[3] + n[6]) + 7 * (n[1] + n[4] + n[7]) + (n[2] + n[5] + n[8])) % 10 === 0 && d !== "000000000";
}

interface BankInput { id?: string; bankName?: string; namesOnAccount?: string; kind?: string; routing?: string; account?: string }

// Save up to two funding bank accounts. Routing and account numbers are encrypted into the existing
// routingNumberEncrypted / accountNumberEncrypted columns; only the last 4 are kept in clear and returned.
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const household = await prisma.household.findUnique({ where: { id: params.id }, include: { accounts: true } });
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const rows: BankInput[] = Array.isArray(body?.accounts) ? body.accounts.slice(0, 2) : [];
  const existing = household.accounts.filter((a) => a.isFundingAccount);
  const sensitiveOn = sensitiveFieldsEnabled();
  // Demo: routing/account numbers are not accepted. Any submitted value rejects the whole request; nothing is written.
  if (!sensitiveOn && rows.some((r) => String(r?.routing ?? "").trim() !== "" || String(r?.account ?? "").trim() !== "")) {
    return NextResponse.json({ error: SENSITIVE_DISABLED_ERROR }, { status: 403 });
  }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const bankName = str(r.bankName);
    const namesOnAccount = str(r.namesOnAccount, 150);
    const kind = r.kind === "savings" ? "savings" : r.kind === "checking" ? "checking" : "";
    const routing = str(r.routing, 20).replace(/[\s-]/g, "");
    const account = str(r.account, 30).replace(/[\s-]/g, "");
    // Row i edits funding account i (the UI sends its id; a missing id falls back to position).
    const current = r.id ? existing.find((a) => a.id === r.id) : existing[i];
    const blank = !bankName && !namesOnAccount && !routing && !account;
    if (blank && !current) continue; // optional second account left empty
    const label = i === 0 ? "Bank account" : "Additional bank account";
    if (!bankName || !namesOnAccount || !kind) {
      return NextResponse.json({ error: `${label}: bank name, exact name(s) on account and checking/savings are required.` }, { status: 400 });
    }
    if (routing && !validRouting(routing)) return NextResponse.json({ error: `${label}: routing number must be 9 valid digits.` }, { status: 400 });
    if (account && !/^\d{4,17}$/.test(account)) return NextResponse.json({ error: `${label}: account number must be 4–17 digits.` }, { status: 400 });
    if (sensitiveOn && !current && (!routing || !account)) {
      return NextResponse.json({ error: `${label}: routing and account numbers are required.` }, { status: 400 });
    }
    const data = {
      institution: bankName,
      accountName: namesOnAccount,
      accountType: `FUNDING:${kind}`,
      isFundingAccount: true,
      ...(routing ? { routingNumberEncrypted: encryptField(routing), routingNumberLast4: routing.slice(-4) } : {}),
      ...(account ? { accountNumberEncrypted: encryptField(account), accountNumberLast4: account.slice(-4) } : {})
    };
    if (current) await prisma.account.update({ where: { id: current.id }, data });
    else await prisma.account.create({ data: { householdId: params.id, ...data } });
  }

  await writeAuditEvent({ actor: "client", householdId: params.id, action: "FUNDING_BANK_SAVED", step: "bank", details: { count: rows.length } });
  const fresh = await prisma.account.findMany({ where: { householdId: params.id } });
  return NextResponse.json({ ok: true, accounts: buildFundingAccounts(fresh, sensitiveOn) });
}
