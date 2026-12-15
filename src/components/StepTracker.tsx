import Link from "next/link";
import type { StepView } from "@/lib/progress";

export function StepTracker({ householdId, currentStep, steps }: { householdId: string; currentStep: string; steps: StepView[] }) {
  const required = steps.filter((s) => s.required);
  const pct = Math.round((required.filter((s) => s.complete).length / required.length) * 100);
  return (
    <nav aria-label="Onboarding progress" className="bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-5xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between text-xs text-slate-700 mb-2">
          <span className="font-semibold">Intake Progress</span>
          <span className="font-semibold" data-testid="progress-pct">{pct}% Complete</span>
        </div>
        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mb-3">
          <div className="h-2 bg-brand-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
        <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 text-[11px]">
          {steps.map((s, idx) => {
            const isCurrent = s.key === currentStep;
            const cls = `block h-full rounded-md px-2 py-1.5 border ${
              isCurrent
                ? "border-brand-primary bg-slate-100 font-semibold text-brand-primary"
                : s.complete
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`;
            return (
              <li key={s.key} data-step={s.key}>
                <Link href={`/onboarding/${householdId}/${s.slug}`} className={cls} aria-current={isCurrent ? "step" : undefined}>
                  <span className="flex items-start justify-between gap-1">
                    <span>
                      {idx + 1}. {s.label}
                      {!s.required && <span className="block text-[10px] font-normal text-slate-500">optional</span>}
                      {s.notApplicable && <span className="block text-[10px] font-normal text-slate-500">not applicable</span>}
                    </span>
                    {s.complete && <span aria-label="Complete">✓</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
