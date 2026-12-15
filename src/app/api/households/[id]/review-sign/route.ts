import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getESignProvider } from "@/lib/adapters/esign";
import { writeAuditEvent } from "@/lib/audit";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";
import { buildSummary, summaryLines } from "@/lib/summary";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { typedName, attested } = await req.json();
  if (!typedName || !attested) {
    return NextResponse.json({ error: "Typed name and attestation checkbox are required." }, { status: 400 });
  }
  const household = await loadHousehold(params.id);
  if (!household) return NextResponse.json({ error: "Household not found." }, { status: 404 });

  // Every required section before Review & Sign must be complete (or marked not applicable).
  const steps = computeSteps(household);
  const reviewIdx = steps.findIndex((s) => s.key === "reviewSign");
  const open = steps.slice(0, reviewIdx).filter((s) => s.required && !s.complete);
  if (open.length) {
    return NextResponse.json({ error: "Finish these sections first: " + open.map((s) => s.label).join(", ") + "." }, { status: 400 });
  }

  const ip = headers().get("x-forwarded-for") || "127.0.0.1";
  const signer = getESignProvider();
  const signResult = await signer.signAndStore({
    householdId: household.id,
    householdName: household.displayName,
    typedName,
    attested: true,
    ipAddress: ip,
    summaryLines: ["Tier: " + household.tier, ...summaryLines(buildSummary(household))]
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
    details: { provider: signResult.provider, storageRef: signResult.storageRef, pdfSha256: signResult.pdfSha256 }
  });

  return NextResponse.json({ ok: true, result: signResult });
}
