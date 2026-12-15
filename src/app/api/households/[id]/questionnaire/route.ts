import { stripSsnLikeObject } from "@/lib/sanitize";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAuditEvent } from "@/lib/audit";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json();
  const { complete } = body;
  // Never store SSN-like keys or values from free-form answers (recursive).
  const answers = stripSsnLikeObject(body.answers);

  await prisma.household.update({
    where: { id: params.id },
    data: { questionnaireJson: JSON.stringify(answers ?? {}) }
  });

  await prisma.stepProgress.upsert({
    where: { householdId_step: { householdId: params.id, step: "questionnaire" } },
    update: {
      status: complete ? "complete" : "in_progress",
      completedAt: complete ? new Date() : null
    },
    create: {
      householdId: params.id,
      step: "questionnaire",
      status: complete ? "complete" : "in_progress",
      completedAt: complete ? new Date() : null
    }
  });

  if (complete) {
    await writeAuditEvent({
      actor: "client",
      householdId: params.id,
      action: "QUESTIONNAIRE_COMPLETED",
      step: "questionnaire",
      details: { topicsAnswered: Object.keys(answers ?? {}).length }
    });
  }

  return NextResponse.json({ ok: true });
}
