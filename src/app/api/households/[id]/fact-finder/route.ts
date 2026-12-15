import { getStatements } from "@/lib/accounts";
import { stripSsnLikeObject } from "@/lib/sanitize";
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

  // Accounts are entered as uploaded statements + tags (see /accounts). Typed account/routing numbers,
  // balances and institutions are no longer accepted; drop them if an old client sends them.
  for (const k of ["fundingAccountNumber", "fundingRoutingNumber", "accountNumber", "routingNumber", "balance", "institution"]) {
    delete sanitized[k];
  }

  if (complete && (await getStatements(params.id)).length === 0) {
    return NextResponse.json({ error: "Add at least one account statement before finishing the Fact Finder." }, { status: 400 });
  }

  // Beneficiary SSNs are never collected or stored. Recursively drop SSN-like keys/values (nested objects and
  // arrays too) so nothing sensitive lands in factFinderJson; primarySsn was already encrypted above.
  const cleaned = stripSsnLikeObject(sanitized);

  await prisma.household.update({
    where: { id: params.id },
    data: { factFinderJson: JSON.stringify(cleaned) }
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
