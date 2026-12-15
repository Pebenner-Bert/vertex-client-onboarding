import { redirect } from "next/navigation";

// Old URL kept so earlier links still work.
export default function OldStep({ params }: { params: { householdId: string } }) {
  redirect(`/onboarding/${params.householdId}/review-confirm`);
}
