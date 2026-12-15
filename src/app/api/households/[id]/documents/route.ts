import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { sha256Buffer } from "@/lib/crypto";
import { writeAuditEvent, isWithinRetention } from "@/lib/audit";
import { getRetentionUntil } from "@/lib/constants";
import { ALL_SLOTS } from "@/lib/sections";
import { sensitiveFieldsEnabled, SENSITIVE_DISABLED_ERROR, SENSITIVE_DOC_TYPES } from "@/lib/sensitive";
import { sniffFileType } from "@/lib/filetype";

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB

// Upload (or replace) the file for one named upload slot (see lib/sections.ts).
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const formData = await req.formData();
  const docType = String(formData.get("docType") || "");
  const file = formData.get("file") as File | null;
  const slot = ALL_SLOTS.find((s) => s.docType === docType);
  if (!slot) return NextResponse.json({ error: "Unknown document slot." }, { status: 404 });
  // Demo: the voided check (full bank numbers) is a placeholder slot. Reject before reading the file; nothing is stored.
  if ((slot.sensitive || SENSITIVE_DOC_TYPES.has(docType)) && !sensitiveFieldsEnabled()) {
    return NextResponse.json({ error: SENSITIVE_DISABLED_ERROR }, { status: 403 });
  }
  if (!file || typeof file === "string") return NextResponse.json({ error: "Attach a file." }, { status: 400 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Only PDF, JPG, and PNG files are allowed." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "File exceeds 20 MB limit." }, { status: 400 });
  const household = await prisma.household.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });

  const buffer = Buffer.from(await file.arrayBuffer());
  if (sniffFileType(buffer) !== file.type) return NextResponse.json({ error: "The file content is not a PDF, JPG or PNG." }, { status: 400 });
  const hash = sha256Buffer(buffer);
  const stored = await getStorageAdapter().uploadFile({ householdId: params.id, fileName: `${docType}-${file.name}`, buffer });
  const existing = await prisma.document.findUnique({ where: { householdId_docType: { householdId: params.id, docType } } });
  const data = {
    status: "uploaded",
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    storageRef: stored.storageRef,
    sha256: hash,
    uploadedAt: new Date()
  };
  const document = existing
    ? await prisma.document.update({ where: { id: existing.id }, data })
    : await prisma.document.create({
        data: { householdId: params.id, docType, label: slot.label, required: Boolean(slot.required), retentionUntil: getRetentionUntil(), ...data }
      });

  await writeAuditEvent({
    actor: "client",
    householdId: params.id,
    action: existing && existing.status !== "missing" ? "DOCUMENT_REPLACED" : "DOCUMENT_UPLOADED",
    step: slot.section,
    details: { docType, provider: stored.provider, sizeBytes: file.size, sha256: hash }
  });
  return NextResponse.json({ ok: true, document: { docType, fileName: file.name, status: "uploaded" } });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const { docType } = await req.json();
  const doc = await prisma.document.findUnique({ where: { householdId_docType: { householdId: params.id, docType } } });
  if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  if (isWithinRetention(doc.retentionUntil)) {
    await writeAuditEvent({ actor: "client", householdId: params.id, action: "DOCUMENT_DELETE_BLOCKED_RETENTION", step: null, details: { docType } });
    return NextResponse.json({ error: "Deletion blocked: document is within the 5-year records retention window (Rule 204-2)." }, { status: 403 });
  }
  return NextResponse.json({ error: "Deletion is not available in the demo." }, { status: 403 });
}
