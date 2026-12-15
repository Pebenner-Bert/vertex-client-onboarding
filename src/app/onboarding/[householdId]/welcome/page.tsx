import { isChecklistDoc, isStatementDoc } from "@/lib/accounts";
import { ExampleTag } from "@/components/ExampleTag";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { ONBOARDING_STEPS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function WelcomePage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true, documents: true }
  });
  if (!household) return notFound();

  // Account statements (from the Fact Finder) count as one required item; legacy statement rows are ignored.
  const statementsIn = household.documents.some((d) => isStatementDoc(d) && d.status !== "missing");
  const checklistReq = household.documents.filter((d) => isChecklistDoc(d) && d.required);
  const reqDocs = [...checklistReq, { required: true, status: statementsIn ? "uploaded" : "missing" }];
  const recDocs = reqDocs.filter((d) => d.status === "uploaded" || d.status === "accepted");
  const docPct = reqDocs.length ? Math.round((recDocs.length / reqDocs.length) * 100) : 100;

  const incompleteSteps = ONBOARDING_STEPS.filter((s) => {
    const found = household.stepProgress.find((p) => p.step === s.key);
    return !found || found.status !== "complete";
  });

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="welcome" progress={household.stepProgress} />
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div
            role="region"
            aria-label="Welcome video placeholder"
            className="relative aspect-video max-h-64 w-full rounded-lg bg-slate-900 text-white flex flex-col items-center justify-center p-6 overflow-hidden border border-slate-700"
          >
            <div className="w-14 h-14 rounded-full bg-white/15 border border-white/30 flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-white ml-1" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <p className="text-base sm:text-lg font-semibold text-center">
              This is the future home of your welcome video
            </p>
            <p className="text-xs text-slate-300 mt-1 text-center">
              Welcome video – to be recorded (15 seconds)
            </p>
            <div className="absolute bottom-0 inset-x-0 bg-slate-950/80 px-4 py-2 flex items-center gap-3 text-[11px] text-slate-300">
              <span>0:00</span>
              <div className="flex-1 h-1 bg-slate-700 rounded-full overflow-hidden">
                <div className="w-0 h-full bg-brand-accent" />
              </div>
              <span>0:15</span>
            </div>
          </div>
          <h1 className="mt-5 text-2xl font-bold text-brand-primary">Welcome, {household.displayName}<ExampleTag /></h1>
          <p className="mt-2 text-slate-700 text-sm">
            This demo intake site collects your household, account and document information after your intro meeting, using example data. Your progress saves automatically so you can pause and return anytime.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-base font-semibold text-slate-900">Required Documents</h2>
            <p className="text-sm text-slate-600 mt-1">
              {recDocs.length} of {reqDocs.length} required items received ({docPct}%)
            </p>
            <div className="w-full bg-slate-200 h-3 rounded-full overflow-hidden mt-3">
              <div className="h-3 bg-brand-accent" style={{ width: `${docPct}%` }} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-base font-semibold text-slate-900">What&apos;s Left</h2>
            {incompleteSteps.length === 0 ? (
              <p className="text-sm text-emerald-800 mt-2">All onboarding steps are complete.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {incompleteSteps.map((s) => (
                  <li key={s.key}>
                    <Link
                      href={`/onboarding/${household.id}/${s.slug}`}
                      className="text-brand-primary underline hover:opacity-80"
                    >
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <Link
            href={`/onboarding/${household.id}/fact-finder`}
            className="rounded-md bg-brand-primary text-white text-sm font-semibold px-5 py-2.5 hover:opacity-90"
          >
            Start Intake
          </Link>
        </div>
      </div>
    </div>
  );
}
