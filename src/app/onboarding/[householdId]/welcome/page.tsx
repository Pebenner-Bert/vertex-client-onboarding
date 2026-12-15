import { ExampleTag } from "@/components/ExampleTag";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StepTracker } from "@/components/StepTracker";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";

export const dynamic = "force-dynamic";

export default async function WelcomePage({ params }: { params: { householdId: string } }) {
  const household = await loadHousehold(params.householdId);
  if (!household) return notFound();
  const steps = computeSteps(household);
  const left = steps.filter((s) => s.required && !s.complete && s.key !== "handoff");

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="welcome" steps={steps} />
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div
            role="region"
            aria-label="Welcome video placeholder"
            className="relative aspect-video max-h-56 w-full rounded-lg bg-slate-900 text-white flex flex-col items-center justify-center p-6 border border-slate-700"
          >
            <p className="text-base font-semibold text-center">This is the future home of your welcome video</p>
            <p className="text-xs text-slate-300 mt-1 text-center">Welcome video – to be recorded (15 seconds)</p>
          </div>
          <h1 className="mt-5 text-2xl font-bold text-brand-primary">Welcome, {household.displayName}<ExampleTag /></h1>
          <p className="mt-2 text-slate-700 text-sm">
            This demo intake collects your household details, accounts and documents, one section at a time. Mark any section that doesn&apos;t apply to you as not applicable. Your progress saves as you go.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">What&apos;s left</h2>
          {left.length === 0 ? (
            <p className="text-sm text-emerald-800 mt-2">Every required section is complete.</p>
          ) : (
            <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2" data-testid="whats-left">
              {left.map((s) => (
                <li key={s.key}>
                  <Link href={"/onboarding/" + household.id + "/" + s.slug} className="text-brand-primary underline hover:opacity-80">{s.label}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end">
          <Link href={"/onboarding/" + household.id + "/personal"} className="rounded-md bg-brand-primary text-white text-sm font-semibold px-5 py-2.5 hover:opacity-90">
            Start with Demographic Information
          </Link>
        </div>
      </div>
    </div>
  );
}
