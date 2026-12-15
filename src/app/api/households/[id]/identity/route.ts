import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryptField, getLast4 } from "@/lib/crypto";
import { getIdentityVerifier } from "@/lib/adapters/identity";
import { writeAuditEvent } from "@/lib/audit";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json();
  const { firstName, lastName, dob, address, idType, idNumber, idIssuingState, idExpiry } = body;

  if (!firstName || !lastName || !dob || !address || !idType || !idNumber || !idIssuingState || !idExpiry) {
    return NextResponse.json({ error: "All identity fields are required." }, { status: 400 });
  }

  const primary = await prisma.client.findFirst({
    where: { householdId: params.id, role: "PRIMARY" }
  });
  if (!primary) {
    return NextResponse.json({ error: "Primary client not found." }, { status: 404 });
  }

  const verifier = getIdentityVerifier();
  const result = await verifier.verify({
    householdId: params.id,
    clientId: primary.id,
    legalName: `${firstName} ${lastName}`,
    dob,
    idType,
    idIssuingState,
    idExpiry
  });

  await prisma.client.update({
    where: { id: primary.id },
    data: {
      firstName,
      lastName,
      dob,
      address,
      idType,
      idNumberEncrypted: encryptField(String(idNumber).trim()),
      idNumberLast4: getLast4(String(idNumber).trim()),
      idIssuingState,
      idExpiry,
      kycStatus: result.status
    }
  });

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "identity" } },
    update: { status: "complete", completedAt: new Date() },
    create: { householdId: params.id, step: "identity", status: "complete", completedAt: new Date() }
  });

  await writeAuditEvent({
    actor: "client",
    householdId: params.id,
    action: "IDENTITY_VERIFICATION_SUBMITTED",
    step: "identity",
    details: {
      provider: result.provider,
      status: result.status,
      referenceId: result.referenceId
    }
  });

  return NextResponse.json({ ok: true, result });
}
