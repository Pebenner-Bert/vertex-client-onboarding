import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { QuestionnaireClient } from "./QuestionnaireClient";

export const dynamic = "force-dynamic";

export default async function QuestionnairePage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true }
  });
  if (!household) return notFound();

  const initialAnswers = JSON.parse(household.questionnaireJson || "{}");

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="questionnaire" progress={household.stepProgress} />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <QuestionnaireClient householdId={household.id} initialAnswers={initialAnswers} />
      </div>
    </div>
  );
}
