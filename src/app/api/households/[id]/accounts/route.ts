import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { sha256Buffer } from "@/lib/crypto";
import { writeAuditEvent } from "@/lib/audit";
import { getRetentionUntil } from "@/lib/constants";
import { getSection } from "@/lib/sections";
import { STATEMENT_DOC_PREFIX, parseAccountMeta } from "@/lib/accounts";
import { sniffFileType } from "@/lib/filetype";

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB
const SSN_LIKE = /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/;
const LONG_DIGITS = /\d{5,}/; // nicknames must not carry account numbers

function cleanNickname(raw: unknown): string | { error: string } {
  const nick = String(raw ?? "").normalize("NFKC").trim().slice(0, 60);
  if (SSN_LIKE.test(nick) || LONG_DIGITS.test(nick.replace(/[\s.\-_/\\\u2010-\u2015\u2212]/g, ""))) {
    return { error: "Please don't put account or Social Security numbers in the nickname." };
  }
  return nick;
}

function cleanTags(sectionKey: string, raw: unknown[]): string[] | { error: string } {
  const section = getSection(sectionKey);
  if (!section || section.kind !== "accounts") return { error: "Unknown account section." };
  const tags = Array.from(new Set(raw.map((t) => String(t))));
  if (tags.length === 0) return { error: "Pick at least one account-type tag." };
  if (!tags.every((t) => section.tags?.includes(t))) return { error: "That tag doesn't belong to this section." };
  return tags;
}

// Add an account to a section: upload its statement, pick tag(s) from that section, optional nickname.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const household = await prisma.household.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });
  const form = await req.formData();
  const section = String(form.get("section") || "");
  const file = form.get("file") as File | null;
  const tags = cleanTags(section, form.getAll("tags"));
  if (!Array.isArray(tags)) return NextResponse.json(tags, { status: 400 });
  const nickname = cleanNickname(form.get("nickname"));
  if (typeof nickname !== "string") return NextResponse.json(nickname, { status: 400 });
  if (!file || typeof file === "string") return NextResponse.json({ error: "Attach the account statement." }, { status: 400 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Only PDF, JPG, and PNG files are allowed." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File exceeds 20 MB limit." }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  if (sniffFileType(buffer) !== file.type) return NextResponse.json({ error: "The file content is not a PDF, JPG or PNG." }, { status: 400 });
  const hash = sha256Buffer(buffer);
  const stored = await getStorageAdapter().uploadFile({ householdId: params.id, fileName: `statement-${section}-${file.name}`, buffer });
  const account = await prisma.account.create({
    data: { householdId: params.id, accountType: JSON.stringify({ section, tags }), accountName: nickname, institution: "" }
  });
  await prisma.document.create({
    data: {
      householdId: params.id,
      docType: STATEMENT_DOC_PREFIX + account.id,
      label: "Account statement",
      required: false,
      status: "uploaded",
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      storageRef: stored.storageRef,
      sha256: hash,
      uploadedAt: new Date(),
      retentionUntil: getRetentionUntil()
    }
  });
  await writeAuditEvent({
    actor: "client",
    householdId: params.id,
    action: "ACCOUNT_STATEMENT_UPLOADED",
    step: section,
    details: { accountId: account.id, section, tags, provider: stored.provider, sizeBytes: file.size, sha256: hash }
  });
  return NextResponse.json({ ok: true, statement: { accountId: account.id, section, nickname, tags, fileName: file.name } });
}

// Change the tags or nickname of an account. Statements can't be deleted (5-year retention).
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  const account = await prisma.account.findFirst({ where: { id: String(body.accountId || ""), householdId: params.id, isFundingAccount: false } });
  if (!account) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  const section = parseAccountMeta(account.accountType).section;
  const tags = cleanTags(section, Array.isArray(body.tags) ? body.tags : []);
  if (!Array.isArray(tags)) return NextResponse.json(tags, { status: 400 });
  const nickname = cleanNickname(body.nickname);
  if (typeof nickname !== "string") return NextResponse.json(nickname, { status: 400 });
  await prisma.account.update({ where: { id: account.id }, data: { accountType: JSON.stringify({ section, tags }), accountName: nickname } });
  await writeAuditEvent({ actor: "client", householdId: params.id, action: "ACCOUNT_TAGS_UPDATED", step: section, details: { accountId: account.id, tags } });
  return NextResponse.json({ ok: true });
}
