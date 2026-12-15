import { ExampleTag } from "@/components/ExampleTag";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StepTracker } from "@/components/StepTracker";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";
import { buildSummary } from "@/lib/summary";
import { getSection } from "@/lib/sections";
import { ReviewConfirmClient } from "./ReviewConfirmClient";

export const dynamic = "force-dynamic";

function Row({ label, value, example }: { label: string; value: string | null | undefined; example?: boolean }) {
  return (
    <div className="flex gap-2">
      <dt className="w-36 shrink-0 text-slate-500">{label}</dt>
      <dd className="text-slate-800">{value || "–"}{example && value ? <ExampleTag /> : null}</dd>
    </div>
  );
}

export default async function ReviewConfirmPage({ params }: { params: { householdId: string } }) {
  const household = await loadHousehold(params.householdId);
  if (!household) return notFound();
  const steps = computeSteps(household);
  const s = buildSummary(household);
  const open = steps.slice(0, steps.findIndex((x) => x.key === "reviewConfirm")).filter((x) => x.required && !x.complete);
  const edit = (slug: string) => (
    <Link href={"/onboarding/" + household.id + "/" + slug} className="text-brand-primary underline text-xs">Edit</Link>
  );
  const card = "bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-sm";

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="reviewConfirm" steps={steps} />
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <h1 className="text-2xl font-bold text-brand-primary">Review &amp; Confirm</h1>

        {open.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" data-testid="open-sections">
            Before confirming, finish or mark not applicable:{" "}
            {open.map((o, i) => (
              <span key={o.key}>{i > 0 && ", "}<Link className="underline" href={"/onboarding/" + household.id + "/" + o.slug}>{o.label}</Link></span>
            ))}
          </div>
        )}

        <section className={card}>
          <div className="flex justify-between border-b pb-2"><h2 className="font-semibold">Demographic Information</h2>{edit("personal")}</div>
          {s.clients.map((c) => (
            <dl key={c.role} className="space-y-1">
              <div className="font-semibold text-slate-900">{c.role}: {c.name}<ExampleTag /></div>
              <Row label="Preferred name" value={c.preferredName} />
              <Row label="Date of birth" value={c.dob} example />
              <Row label="SSN" value={c.ssnMasked} example />
              <Row label="U.S. citizen" value={c.citizen === "Y" ? "Yes" : c.citizen === "N" ? "No" : ""} />
              <Row label="Marital status" value={c.maritalStatus} />
              <Row label="Home address" value={c.homeAddress} example />
              <Row label="Mailing address" value={c.mailingAddress} />
              <Row label="Phone (H / W / C)" value={[c.homePhone, c.workPhone, c.cellPhone].map((x) => x || "–").join(" / ")} />
              <Row label="Email" value={c.email} example />
              <Row label="Employer / title" value={[c.employer, c.jobTitle].filter(Boolean).join(", ")} />
              <Row label="Work address" value={c.workAddress} />
            </dl>
          ))}
          <div className="font-semibold text-slate-900 pt-2">Children</div>
          {s.children.length === 0 ? <p className="text-slate-500">None listed.</p> : s.children.map((k, i) => (
            <p key={i}>{k.name}<ExampleTag /> · DOB {k.dob || "–"} · {k.maritalStatus === "M" ? "Married" : k.maritalStatus === "S" ? "Single" : "–"} · U.S. citizen {k.citizen || "–"}</p>
          ))}
          <div className="font-semibold text-slate-900 pt-2">Beneficiaries</div>
          {s.beneficiaries.length === 0 ? <p className="text-slate-500">None listed.</p> : s.beneficiaries.map((b, i) => (
            <p key={i} data-testid="review-beneficiary">{b.fullName}<ExampleTag /> ({b.relationship}) · {b.percent}% {b.designation} · per stirpes {b.perStirpes || "–"} · SSN {b.ssnMasked || "not provided"}{b.ssnMasked && <ExampleTag />}</p>
          ))}
        </section>

        <section className={card}>
          <div className="flex justify-between border-b pb-2"><h2 className="font-semibold">Funding bank account</h2>{edit("section/bank")}</div>
          {s.funding.length === 0 ? <p className="text-slate-500">None added.</p> : s.funding.map((f) => (
            <p key={f.id}>{f.bankName}<ExampleTag /> · {f.namesOnAccount} · {f.kind || "–"} · routing {f.routingMasked || "–"} · account {f.accountMasked || "–"}</p>
          ))}
        </section>

        {s.sections.map((sec) => (
          <section key={sec.key} className={card} data-review-section={sec.key}>
            <div className="flex justify-between border-b pb-2">
              <h2 className="font-semibold">{sec.label}{!sec.required && <span className="ml-2 text-xs font-normal text-slate-500">optional</span>}</h2>
              {edit(getSection(sec.key)!.slug)}
            </div>
            {sec.notApplicable ? <p className="text-slate-500">Not applicable.</p> : (
              <>
                {sec.statements.map((st, i) => (
                  <p key={i}>{st.nickname || "Account"}: {st.tags.join(", ")} <span className="text-xs text-slate-500">({st.fileName})</span></p>
                ))}
                {sec.documents.filter((d) => d.fileName).map((d) => (
                  <p key={d.docType}>{d.label} <span className="text-xs text-slate-500">({d.fileName})</span></p>
                ))}
                {sec.statements.length === 0 && !sec.documents.some((d) => d.fileName) && <p className="text-slate-500">Nothing uploaded yet.</p>}
              </>
            )}
          </section>
        ))}

        <ReviewConfirmClient householdId={household.id} />
      </div>
    </div>
  );
}
