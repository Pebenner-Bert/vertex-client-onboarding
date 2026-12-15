import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryptField, getLast4 } from "@/lib/crypto";
import { writeAuditEvent } from "@/lib/audit";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json();
  const { data, complete } = body;

  // Encrypt any newly provided sensitive fields and strip raw values before storing JSON
  const sanitized = { ...(data ?? {}) };
  const primary = await prisma.client.findFirst({
    where: { householdId: params.id, role: "PRIMARY" }
  });

  if (primary && typeof sanitized.primarySsn === "string" && sanitized.primarySsn.trim()) {
    await prisma.client.update({
      where: { id: primary.id },
      data: {
        ssnEncrypted: encryptField(sanitized.primarySsn.trim()),
        ssnLast4: getLast4(sanitized.primarySsn.trim())
      }
    });
    delete sanitized.primarySsn;
  }

  if (typeof sanitized.fundingAccountNumber === "string" && sanitized.fundingAccountNumber.trim()) {
    const funding = await prisma.account.findFirst({
      where: { householdId: params.id, isFundingAccount: true }
    });
    if (funding) {
      await prisma.account.update({
        where: { id: funding.id },
        data: {
          accountNumberEncrypted: encryptField(sanitized.fundingAccountNumber.trim()),
          accountNumberLast4: getLast4(sanitized.fundingAccountNumber.trim()),
          ...(sanitized.fundingRoutingNumber
            ? {
                routingNumberEncrypted: encryptField(String(sanitized.fundingRoutingNumber).trim()),
                routingNumberLast4: getLast4(String(sanitized.fundingRoutingNumber).trim())
              }
            : {})
        }
      });
    }
    delete sanitized.fundingAccountNumber;
    delete sanitized.fundingRoutingNumber;
  }

  if (typeof sanitized.beneficiarySsn === "string" && sanitized.beneficiarySsn.trim()) {
    const firstBen = await prisma.beneficiary.findFirst({ where: { householdId: params.id } });
    if (firstBen) {
      await prisma.beneficiary.update({
        where: { id: firstBen.id },
        data: {
          ssnEncrypted: encryptField(sanitized.beneficiarySsn.trim()),
          ssnLast4: getLast4(sanitized.beneficiarySsn.trim())
        }
      });
    }
    delete sanitized.beneficiarySsn;
  }

  await prisma.household.update({
    where: { id: params.id },
    data: { factFinderJson: JSON.stringify(sanitized) }
  });

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "factFinder" } },
    update: {
      status: complete ? "complete" : "in_progress",
      completedAt: complete ? new Date() : null
    },
    create: {
      householdId: params.id,
      step: "factFinder",
      status: complete ? "complete" : "in_progress",
      completedAt: complete ? new Date() : null
    }
  });

  if (complete) {
    await writeAuditEvent({
      actor: "client",
      householdId: params.id,
      action: "FACT_FINDER_COMPLETED",
      step: "factFinder",
      details: { ownsBusiness: Boolean(sanitized.ownsBusiness) }
    });
  }

  return NextResponse.json({ ok: true });
}
