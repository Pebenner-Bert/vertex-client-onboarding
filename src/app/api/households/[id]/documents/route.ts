import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { sha256Buffer } from "@/lib/crypto";
import { writeAuditEvent, isWithinRetention } from "@/lib/audit";

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const formData = await req.formData();
  const docType = String(formData.get("docType") || "");
  const file = formData.get("file") as File | null;

  if (!docType || !file) {
    return NextResponse.json({ error: "docType and file are required." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Only PDF, JPG, and PNG files are allowed." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds 20 MB limit." }, { status: 400 });
  }

  const existing = await prisma.document.findUnique({
    where: { householdId_docType: { householdId: params.id, docType } }
  });
  if (!existing) {
    return NextResponse.json({ error: "Unknown document checklist item." }, { status: 404 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const hash = sha256Buffer(buffer);
  const storage = getStorageAdapter();
  const stored = await storage.uploadFile({
    householdId: params.id,
    fileName: `${docType}-${file.name}`,
    buffer
  });

  const isReplacement = existing.status !== "missing";
  const updated = await prisma.document.update({
    where: { id: existing.id },
    data: {
      status: "uploaded",
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      storageRef: stored.storageRef,
      sha256: hash,
      uploadedAt: new Date()
    }
  });

  await writeAuditEvent({
    actor: "client",
    householdId: params.id,
    action: isReplacement ? "DOCUMENT_REPLACED" : "DOCUMENT_UPLOADED",
    step: "documents",
    details: { docType, provider: stored.provider, sizeBytes: file.size, sha256: hash }
  });

  // Mark documents step complete if all required docs are uploaded/accepted
  const requiredDocs = await prisma.document.findMany({
    where: { householdId: params.id, required: true }
  });
  const allRequiredDone = requiredDocs.every((d) => d.status === "uploaded" || d.status === "accepted");

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "documents" } },
    update: {
      status: allRequiredDone ? "complete" : "in_progress",
      completedAt: allRequiredDone ? new Date() : null
    },
    create: {
      householdId: params.id,
      step: "documents",
      status: allRequiredDone ? "complete" : "in_progress",
      completedAt: allRequiredDone ? new Date() : null
    }
  });

  return NextResponse.json({ ok: true, document: updated });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const { docType } = await req.json();
  const doc = await prisma.document.findUnique({
    where: { householdId_docType: { householdId: params.id, docType } }
  });
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  if (isWithinRetention(doc.retentionUntil)) {
    await writeAuditEvent({
      actor: "client",
      householdId: params.id,
      action: "DOCUMENT_DELETE_BLOCKED_RETENTION",
      step: "documents",
      details: { docType, retentionUntil: doc.retentionUntil.toISOString() }
    });
    return NextResponse.json(
      { error: "Deletion blocked: document is within the 5-year records retention window (Rule 204-2)." },
      { status: 403 }
    );
  }
  return NextResponse.json({ ok: true });
}
