import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAuditEvent } from "@/lib/audit";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";

// The client confirms the intake summary is accurate. No signature, no e-sign, no PDF.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  if (body?.confirmed !== true) {
    return NextResponse.json({ error: "Please tick the box to confirm the information is accurate." }, { status: 400 });
  }
  const household = await loadHousehold(params.id);
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });

  // Every required section before Review & Confirm must be complete (or marked not applicable).
  const steps = computeSteps(household);
  const idx = steps.findIndex((s) => s.key === "reviewConfirm");
  const open = steps.slice(0, idx).filter((s) => s.required && !s.complete);
  if (open.length) {
    return NextResponse.json({ error: "Finish these sections first: " + open.map((s) => s.label).join(", ") + "." }, { status: 400 });
  }

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "reviewConfirm" } },
    update: { status: "complete", completedAt: new Date() },
    create: { householdId: params.id, step: "reviewConfirm", status: "complete", completedAt: new Date() }
  });
  await writeAuditEvent({ actor: "client", householdId: params.id, action: "INTAKE_CONFIRMED", step: "reviewConfirm", details: {} });
  return NextResponse.json({ ok: true });
}
