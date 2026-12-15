import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getESignProvider } from "@/lib/adapters/esign";
import { maskLast4 } from "@/lib/crypto";
import { writeAuditEvent } from "@/lib/audit";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { typedName, attested } = await req.json();
  if (!typedName || !attested) {
    return NextResponse.json({ error: "Typed name and attestation checkbox are required." }, { status: 400 });
  }

  const household = await prisma.household.findUnique({
    where: { id: params.id },
    include: { clients: true, accounts: true, documents: true }
  });
  if (!household) {
    return NextResponse.json({ error: "Household not found." }, { status: 404 });
  }

  const ip = headers().get("x-forwarded-for") || "127.0.0.1";
  const summaryLines = [
    `Tier: ${household.tier}`,
    ...household.clients.map(
      (c) => `${c.role}: ${c.firstName} ${c.lastName} | SSN: ${maskLast4(c.ssnLast4, "•••-••-")} | ID: ${maskLast4(c.idNumberLast4)}`
    ),
    ...household.accounts.map(
      (a) => `Account (${a.accountType}): ${a.institution} - ${a.accountName} (${maskLast4(a.accountNumberLast4)})`
    ),
    `Documents Uploaded: ${household.documents.filter((d) => d.status !== "missing").length} / ${household.documents.length}`
  ];

  const signer = getESignProvider();
  const signResult = await signer.signAndStore({
    householdId: household.id,
    householdName: household.displayName,
    typedName,
    attested: true,
    ipAddress: ip,
    summaryLines
  });

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "reviewSign" } },
    update: { status: "complete", completedAt: new Date() },
    create: { householdId: params.id, step: "reviewSign", status: "complete", completedAt: new Date() }
  });

  await writeAuditEvent({
    actor: "client",
    householdId: params.id,
    action: "REVIEW_AND_SIGN_COMPLETED",
    step: "reviewSign",
    details: {
      provider: signResult.provider,
      storageRef: signResult.storageRef,
      pdfSha256: signResult.pdfSha256
    }
  });

  return NextResponse.json({ ok: true, result: signResult });
}
