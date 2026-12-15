import { redirect } from "next/navigation";

// The questionnaire step (goals, risk, time horizon, etc.) was removed: discovery happens in the intro
// meeting, and this site is intake only. Old links go straight to the Fact Finder.
export default function QuestionnaireRemovedPage({ params }: { params: { householdId: string } }) {
  redirect(`/onboarding/${params.householdId}/fact-finder`);
}
