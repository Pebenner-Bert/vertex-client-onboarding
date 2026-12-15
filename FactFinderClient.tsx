"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const SCREENS = [
  "Household & Income",
  "Funding Bank & Beneficiaries",
  "Estate & Insurance",
  "Business Ownership"
];

export function FactFinderClient({
  householdId,
  initialData,
  maskedSsn,
  maskedFundingAcct,
  maskedRouting,
  maskedBeneficiarySsn
}: {
  householdId: string;
  initialData: Record<string, string | boolean>;
  maskedSsn: string;
  maskedFundingAcct: string;
  maskedRouting: string;
  maskedBeneficiarySsn: string;
}) {
  const router = useRouter();
  const [data, setData] = useState<Record<string, string | boolean>>(initialData);
  const [screen, setScreen] = useState(0);
  const [saving, setSaving] = useState(false);

  async function save(nextData: Record<string, string | boolean>, complete = false) {
    setSaving(true);
    try {
      await fetch(`/api/households/${householdId}/fact-finder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: nextData, complete })
      });
    } finally {
      setSaving(false);
    }
  }

  function updateField(key: string, value: string | boolean) {
    setData((prev) => ({ ...prev, [key]: value }));
  }

  async function handleNext() {
    if (screen < SCREENS.length - 1) {
      await save(data, false);
      setScreen(screen + 1);
    } else {
      await save(data, true);
      router.push(`/onboarding/${householdId}/documents`);
      router.refresh();
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>Fact Finder — Screen {screen + 1} of {SCREENS.length}: <strong>{SCREENS[screen]}</strong></span>
        <span>{saving ? "Saving..." : "Autosave enabled"}</span>
      </div>

      {screen === 0 && (
        <section className="space-y-4">
          <h1 className="text-xl font-bold text-brand-primary">Household &amp; Income</h1>
          <p className="text-xs text-slate-600">Primary SSN on file (masked): <strong>{maskedSsn}</strong></p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="text" placeholder="Employer" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={String(data.employer || "")} onChange={(e) => updateField("employer", e.target.value)} onBlur={() => save(data)} />
            <input type="text" placeholder="Annual Household Income Estimate" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={String(data.annualIncome || "")} onChange={(e) => updateField("annualIncome", e.target.value)} onBlur={() => save(data)} />
          </div>
        </section>
      )}

      {screen === 1 && (
        <section className="space-y-4">
          <h1 className="text-xl font-bold text-brand-primary">Funding Bank &amp; Beneficiaries</h1>
          <p className="text-xs text-slate-600">
            Funding Account: <strong>{maskedFundingAcct}</strong> | Routing: <strong>{maskedRouting}</strong> | Primary Beneficiary SSN: <strong>{maskedBeneficiarySsn}</strong>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="text" placeholder="Primary Beneficiary Name & Relationship" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={String(data.beneficiarySummary || "")} onChange={(e) => updateField("beneficiarySummary", e.target.value)} onBlur={() => save(data)} />
            <input type="password" placeholder="Beneficiary SSN (encrypted on save)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={String(data.beneficiarySsn || "")} onChange={(e) => updateField("beneficiarySsn", e.target.value)} onBlur={() => save(data)} />
            <input type="text" placeholder="Tax Preparer Name & Contact" className="rounded-md border border-slate-300 px-3 py-2 text-sm sm:col-span-2" value={String(data.taxPreparer || "")} onChange={(e) => updateField("taxPreparer", e.target.value)} onBlur={() => save(data)} />
          </div>
        </section>
      )}

      {screen === 2 && (
        <section className="space-y-4">
          <h1 className="text-xl font-bold text-brand-primary">Estate Documents &amp; Insurance</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="text" placeholder="Will / Trust / POA / Healthcare Directive (Yes/No & Date)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={String(data.estateDocs || "")} onChange={(e) => updateField("estateDocs", e.target.value)} onBlur={() => save(data)} />
            <input type="text" placeholder="Insurance Policies (Life, Disability, Umbrella)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={String(data.insuranceSummary || "")} onChange={(e) => updateField("insuranceSummary", e.target.value)} onBlur={() => save(data)} />
          </div>
        </section>
      )}

      {screen === 3 && (
        <section className="space-y-4">
          <h1 className="text-xl font-bold text-brand-primary">Business Ownership</h1>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-900">
            <input
              type="checkbox"
              checked={Boolean(data.ownsBusiness)}
              onChange={(e) => {
                const next = { ...data, ownsBusiness: e.target.checked };
                setData(next);
                save(next);
              }}
            />
            I own a business
          </label>
          {Boolean(data.ownsBusiness) && (
            <div className="grid gap-3 sm:grid-cols-2 bg-slate-50 p-4 rounded-md border border-slate-200">
              <input type="text" placeholder="Business Name & Entity Type (LLC, S-Corp, etc.)" className="rounded-md border border-slate-300 px-3 py-2 text-sm bg-white" value={String(data.businessName || "")} onChange={(e) => updateField("businessName", e.target.value)} onBlur={() => save(data)} />
              <input type="text" placeholder="Ownership % & Estimated Value" className="rounded-md border border-slate-300 px-3 py-2 text-sm bg-white" value={String(data.businessValuation || "")} onChange={(e) => updateField("businessValuation", e.target.value)} onBlur={() => save(data)} />
            </div>
          )}
        </section>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={screen === 0}
          onClick={() => setScreen(Math.max(0, screen - 1))}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="rounded-md bg-brand-primary text-white px-5 py-2 text-sm font-semibold hover:opacity-90"
        >
          {screen === SCREENS.length - 1 ? "Complete Fact Finder & Continue" : "Next"}
        </button>
      </div>
    </div>
  );
}
