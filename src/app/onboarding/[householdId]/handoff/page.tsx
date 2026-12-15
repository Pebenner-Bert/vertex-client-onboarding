import { notFound } from "next/navigation";
import { StepTracker } from "@/components/StepTracker";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";
import { HandoffClient } from "./HandoffClient";

export const dynamic = "force-dynamic";

export default async function HandoffPage({ params }: { params: { householdId: string } }) {
  const household = await loadHousehold(params.householdId);
  if (!household) return notFound();
  return (
    <div>
      <StepTracker householdId={household.id} currentStep="handoff" steps={computeSteps(household)} />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <HandoffClient householdId={household.id} alreadyCompleted={Boolean(household.handoffCompletedAt)} />
      </div>
    </div>
  );
}
