import Link from "next/link";
import { notFound } from "next/navigation";
import { StepTracker } from "@/components/StepTracker";
import { AccountStatementsClient } from "@/components/AccountStatementsClient";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";
import { getSection, nextSection, isRequired } from "@/lib/sections";
import { buildStatements, buildFundingAccounts } from "@/lib/accounts";
import { readNotApplicable } from "@/lib/personal";
import { sensitiveFieldsEnabled } from "@/lib/sensitive";
import { NotApplicableToggle, SlotUploads, FundingAccounts } from "./SectionClient";

export const dynamic = "force-dynamic";

export default async function SectionPage({ params }: { params: { householdId: string; section: string } }) {
  const section = getSection(params.section);
  if (!section || (section.kind !== "accounts" && section.kind !== "slots")) return notFound();
  const household = await loadHousehold(params.householdId);
  if (!household) return notFound();

  const steps = computeSteps(household);
  const on = sensitiveFieldsEnabled();
  const me = steps.find((s) => s.key === section.key)!;
  const na = Boolean(readNotApplicable(household.factFinderJson)[section.key]);
  const next = nextSection(section.key);
  const statements = buildStatements(household.accounts, household.documents).filter((s) => s.section === section.key);
  const slots = (section.slots || []).map((slot) => {
    const doc = household.documents.find((d) => d.docType === slot.docType && d.status !== "missing");
    const placeholder = Boolean(slot.sensitive) && !on;
    return { docType: slot.docType, label: slot.label, required: Boolean(slot.required) && !placeholder, fileName: placeholder ? null : doc?.fileName || null, placeholder };
  });
  const card = "bg-white border border-slate-200 rounded-lg p-5 space-y-4";

  return (
    <div>
      <StepTracker householdId={household.id} currentStep={section.key} steps={steps} />
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-brand-primary">{section.label}</h1>
            {!isRequired(section, household.tier) && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Optional for this household</span>}
            {me.complete && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900" data-testid="section-complete">Complete</span>}
          </div>
          {section.intro && <p className="text-sm text-slate-600">{section.intro}</p>}
          {section.allowNotApplicable && <NotApplicableToggle householdId={household.id} section={section.key} initial={na} />}
        </header>

        {!na && section.funding && (
          <section className={card} aria-labelledby="h-funding">
            <h2 id="h-funding" className="text-lg font-semibold text-slate-900">Funding bank account</h2>
            <p className="text-xs text-slate-600">The account used to fund your new accounts. {on ? "Routing and account numbers are encrypted when saved." : "Routing and account numbers are collected securely at launch; the demo shows placeholders."}</p>
            <FundingAccounts householdId={household.id} initial={buildFundingAccounts(household.accounts, on)} sensitiveEnabled={on} />
          </section>
        )}

        {!na && slots.length > 0 && (
          <section className={card} aria-labelledby="h-slots">
            <h2 id="h-slots" className="text-lg font-semibold text-slate-900">{section.funding ? "Voided check" : "Documents"}</h2>
            {section.funding && <p className="text-xs text-slate-600">{on ? "Please submit a voided check for the funding account." : "At launch you will be asked for a voided check for the funding account."}</p>}
            <SlotUploads householdId={household.id} slots={slots} />
          </section>
        )}

        {!na && section.kind === "accounts" && (
          <section className={card} aria-labelledby="h-statements">
            <h2 id="h-statements" className="text-lg font-semibold text-slate-900">{section.funding ? "Bank and money market statements (last three months)" : "Accounts"}</h2>
            <AccountStatementsClient householdId={household.id} section={section.key} tagOptions={section.tags || []} initialStatements={statements} />
          </section>
        )}

        {na && <p className="text-sm text-slate-600 bg-white border border-slate-200 rounded-lg p-5">Marked not applicable. Uncheck the box above if that changes.</p>}

        <div className="flex justify-end">
          {next && (
            <Link href={"/onboarding/" + household.id + "/" + next.slug} className="rounded-md bg-brand-primary text-white text-sm font-semibold px-5 py-2.5 hover:opacity-90">
              Continue to {next.label}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
