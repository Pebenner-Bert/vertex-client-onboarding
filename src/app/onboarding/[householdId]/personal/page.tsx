import { notFound } from "next/navigation";
import { StepTracker } from "@/components/StepTracker";
import { loadHousehold } from "@/lib/household";
import { computeSteps } from "@/lib/progress";
import { readPersonal, MARITAL_STATUSES, type Address, type PersonExtra } from "@/lib/personal";
import { maskSsnLast4 } from "@/lib/ssn";
import { nextSection } from "@/lib/sections";
import { sensitiveFieldsEnabled } from "@/lib/sensitive";
import { PersonalClient, EMPTY_PERSON, type PersonV, type BeneficiaryV } from "./PersonalClient";

export const dynamic = "force-dynamic";

const addr = (a?: Address) => ({ street: a?.street || "", city: a?.city || "", state: a?.state || "", zip: a?.zip || "" });

function toView(c: { firstName: string; lastName: string; dob: string | null; phone: string | null; email: string | null; address: string | null; employer: string | null }, x: PersonExtra = {}): PersonV {
  const home = addr(x.homeAddress);
  // Older rows only have the formatted address column; show it in the street line.
  if (!home.street && !home.city && c.address) home.street = c.address;
  return {
    ...EMPTY_PERSON,
    firstName: c.firstName,
    lastName: c.lastName,
    middleName: x.middleName || "",
    preferredName: x.preferredName || "",
    citizen: x.citizen || "",
    maritalStatus: x.maritalStatus || "",
    dob: c.dob || "",
    homeAddress: home,
    mailingSameAsHome: x.mailingSameAsHome !== false,
    mailingAddress: addr(x.mailingAddress),
    homePhone: x.homePhone || "",
    workPhone: x.workPhone || "",
    cellPhone: c.phone || "",
    email: c.email || "",
    employer: c.employer || "",
    jobTitle: x.jobTitle || "",
    workAddress: addr(x.workAddress)
  };
}

export default async function PersonalPage({ params }: { params: { householdId: string } }) {
  const household = await loadHousehold(params.householdId);
  if (!household) return notFound();
  const p = readPersonal(household.factFinderJson);
  const primary = household.clients.find((c) => c.role === "PRIMARY");
  const spouse = household.clients.find((c) => c.role !== "PRIMARY");
  if (!primary) return notFound();
  const on = sensitiveFieldsEnabled(); // demo: stored last-4 values are not sent to the page

  // Children and beneficiaries: the JSON rows win; older households fall back to the Child / Beneficiary tables.
  const children = p.children.length
    ? p.children
    : household.children.slice(0, 4).map((c) => ({ name: c.fullName, dob: c.dob || "", maritalStatus: "", citizen: "" }));
  const beneficiaries: BeneficiaryV[] = p.beneficiaries
    ? p.beneficiaries.map((b) => ({ id: b.id, fullName: b.fullName, relationship: b.relationship, percent: b.percent, designation: b.designation, perStirpes: b.perStirpes, ssnMasked: on ? maskSsnLast4(b.ssnLast4) : null }))
    : household.beneficiaries.slice(0, 5).map((b, i) => ({ id: "legacy" + i, fullName: b.fullName, relationship: b.relationship, percent: b.percentage, designation: "primary", perStirpes: "", ssnMasked: null }));

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="personal" steps={computeSteps(household)} />
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-brand-primary">Demographic Information</h1>
          <p className="text-sm text-slate-600 mt-1">Client and spouse details, children and beneficiaries.</p>
        </header>
        <PersonalClient
          householdId={household.id}
          sensitiveEnabled={on}
          nextHref={"/onboarding/" + household.id + "/" + (nextSection("personal")?.slug || "review-confirm")}
          maritalStatuses={MARITAL_STATUSES}
          primary={toView(primary, p.clients.PRIMARY)}
          primarySsnMasked={on ? maskSsnLast4(primary.ssnLast4) : null}
          spouse={spouse ? toView(spouse, p.clients.SPOUSE) : null}
          spouseSsnMasked={on ? maskSsnLast4(spouse?.ssnLast4) : null}
          children={children}
          beneficiaries={beneficiaries}
        />
      </div>
    </div>
  );
}
