import { buildStatements } from "@/lib/accounts";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEMoneyAdapter } from "@/lib/adapters/emoney";
import { writeAuditEvent } from "@/lib/audit";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.id },
    include: { clients: true, accounts: true, documents: true }
  });
  if (!household) {
    return NextResponse.json({ error: "Household not found." }, { status: 404 });
  }

  const adapter = getEMoneyAdapter();
  const result = await adapter.handoff({
    householdId: household.id,
    householdName: household.displayName,
    tier: household.tier,
    clients: household.clients.map((c) => ({
      role: c.role,
      firstName: c.firstName,
      lastName: c.lastName,
      dob: c.dob,
      email: c.email
    })),
    accounts: buildStatements(household.accounts, household.documents).map((st) => ({
      nickname: st.nickname,
      tags: st.tags,
      statementFileName: st.fileName,
      statementStorageRef: st.storageRef
    }))
  });

  await prisma.household.update({
    where: { id: params.id },
    data: { handoffCompletedAt: new Date() }
  });

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "handoff" } },
    update: { status: "complete", completedAt: new Date() },
    create: { householdId: params.id, step: "handoff", status: "complete", completedAt: new Date() }
  });

  await writeAuditEvent({
    actor: "system",
    householdId: params.id,
    action: "EMONEY_HANDOFF_EXPORTED",
    step: "handoff",
    details: {
      adapter: result.adapter,
      jsonStorageRef: result.jsonStorageRef,
      csvStorageRef: result.csvStorageRef,
      pdfStorageRef: result.pdfStorageRef
    }
  });

  return NextResponse.json({ ok: true, result });
}
