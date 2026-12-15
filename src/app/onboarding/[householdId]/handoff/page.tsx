import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { HandoffClient } from "./HandoffClient";

export const dynamic = "force-dynamic";

export default async function HandoffPage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true }
  });
  if (!household) return notFound();

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="handoff" progress={household.stepProgress} />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <HandoffClient householdId={household.id} alreadyCompleted={Boolean(household.handoffCompletedAt)} />
      </div>
    </div>
  );
}
