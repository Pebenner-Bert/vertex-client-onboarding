import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEMoneyAdapter } from "@/lib/adapters/emoney";
import { writeAuditEvent } from "@/lib/audit";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";
import { buildSummary } from "@/lib/summary";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const household = await loadHousehold(params.id);
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });
  if (!computeSteps(household).find((s) => s.key === "reviewConfirm")?.complete) {
    return NextResponse.json({ error: "Review & Confirm must be completed first." }, { status: 400 });
  }

  const result = await getEMoneyAdapter().handoff({
    householdId: household.id,
    householdName: household.displayName,
    tier: household.tier,
    summary: buildSummary(household)
  });

  await prisma.household.update({ where: { id: params.id }, data: { handoffCompletedAt: new Date() } });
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
    details: { adapter: result.adapter, jsonStorageRef: result.jsonStorageRef, csvStorageRef: result.csvStorageRef, pdfStorageRef: result.pdfStorageRef }
  });

  return NextResponse.json({ ok: true, result });
}
