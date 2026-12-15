import Link from "next/link";
import { ONBOARDING_STEPS } from "@/lib/constants";

interface StepProgressItem {
  step: string;
  status: string;
}

export function StepTracker({
  householdId,
  currentStep,
  progress
}: {
  householdId: string;
  currentStep: string;
  progress: StepProgressItem[];
}) {
  const statusMap = new Map(progress.map((p) => [p.step, p.status]));
  const completedCount = progress.filter((p) => p.status === "complete").length;
  const pct = Math.round((completedCount / ONBOARDING_STEPS.length) * 100);

  // Allow clicking any completed step or the first incomplete step (natural gate)
  let highestUnlockedIdx = 0;
  for (let i = 0; i < ONBOARDING_STEPS.length; i++) {
    const st = statusMap.get(ONBOARDING_STEPS[i].key);
    if (st === "complete") {
      highestUnlockedIdx = Math.min(i + 1, ONBOARDING_STEPS.length - 1);
    } else {
      break;
    }
  }

  return (
    <nav aria-label="Onboarding progress" className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
      <div className="max-w-5xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between text-xs text-slate-700 mb-2">
          <span className="font-semibold">Onboarding Progress</span>
          <span className="font-semibold">{pct}% Complete</span>
        </div>
        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mb-3">
          <div className="h-2 bg-brand-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
          {ONBOARDING_STEPS.map((s, idx) => {
            const st = statusMap.get(s.key) || "not_started";
            const isCurrent = s.key === currentStep;
            const unlocked = idx <= highestUnlockedIdx || st === "complete" || isCurrent;
            const baseClass = `block rounded-md px-2.5 py-2 border transition ${
              isCurrent
                ? "border-brand-primary bg-slate-100 font-semibold text-brand-primary"
                : st === "complete"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : unlocked
                ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                : "border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed"
            }`;
            return (
              <li key={s.key}>
                {unlocked ? (
                  <Link href={`/onboarding/${householdId}/${s.slug}`} className={baseClass}>
                    <div className="flex items-center justify-between">
                      <span>{idx + 1}. {s.label}</span>
                      {st === "complete" && <span aria-label="Complete">✓</span>}
                    </div>
                  </Link>
                ) : (
                  <div className={baseClass} aria-disabled="true">
                    <div className="flex items-center justify-between">
                      <span>{idx + 1}. {s.label}</span>
                      <span aria-label="Locked">🔒</span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
