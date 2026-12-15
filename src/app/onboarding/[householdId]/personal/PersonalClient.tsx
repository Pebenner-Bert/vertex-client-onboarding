"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SsnField } from "@/components/SsnField";
import { ExampleTag } from "@/components/ExampleTag";
import { SensitivePlaceholder } from "@/components/SensitivePlaceholder";

export interface AddressV { street: string; city: string; state: string; zip: string }
export interface PersonV {
  firstName: string; middleName: string; lastName: string; preferredName: string;
  citizen: string; maritalStatus: string; dob: string;
  homeAddress: AddressV; mailingSameAsHome: boolean; mailingAddress: AddressV;
  homePhone: string; workPhone: string; cellPhone: string; email: string;
  employer: string; jobTitle: string; workAddress: AddressV;
}
export interface ChildV { name: string; dob: string; maritalStatus: string; citizen: string }
export interface BeneficiaryV { id: string; fullName: string; relationship: string; percent: number | string; designation: string; perStirpes: string; ssnMasked: string | null }

const EMPTY_ADDR: AddressV = { street: "", city: "", state: "", zip: "" };
export const EMPTY_PERSON: PersonV = {
  firstName: "", middleName: "", lastName: "", preferredName: "", citizen: "", maritalStatus: "", dob: "",
  homeAddress: EMPTY_ADDR, mailingSameAsHome: true, mailingAddress: EMPTY_ADDR, homePhone: "", workPhone: "", cellPhone: "",
  email: "", employer: "", jobTitle: "", workAddress: EMPTY_ADDR
};

const input = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white";
const lbl = "block text-xs font-medium text-slate-700 mb-1";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={lbl}>{label}</span>
      {children}
    </label>
  );
}

function AddressFields({ prefix, value, onChange }: { prefix: string; value: AddressV; onChange: (a: AddressV) => void }) {
  const set = (k: keyof AddressV) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      <div className="sm:col-span-6"><Field label={prefix}><input className={input} value={value.street} onChange={set("street")} /></Field></div>
      <div className="sm:col-span-3"><Field label="City"><input className={input} value={value.city} onChange={set("city")} /></Field></div>
      <div className="sm:col-span-1"><Field label="State"><input className={input} maxLength={30} value={value.state} onChange={set("state")} /></Field></div>
      <div className="sm:col-span-2"><Field label="Zip"><input className={input} maxLength={10} inputMode="numeric" value={value.zip} onChange={set("zip")} /></Field></div>
    </div>
  );
}

function YesNo({ label, value, onChange, name }: { label: string; value: string; onChange: (v: string) => void; name: string }) {
  return (
    <fieldset>
      <legend className={lbl}>{label}</legend>
      <div className="flex gap-4 text-sm py-2">
        {["Y", "N"].map((v) => (
          <label key={v} className="flex items-center gap-1">
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} /> {v === "Y" ? "Yes" : "No"}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PersonForm({ who, role, value, onChange, maritalStatuses }: { who: string; role: string; value: PersonV; onChange: (p: PersonV) => void; maritalStatuses: string[] }) {
  const set = (k: keyof PersonV) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="space-y-4" data-testid={"person-" + role}>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="First name"><input className={input} value={value.firstName} onChange={set("firstName")} /></Field>
        <Field label="Middle name"><input className={input} value={value.middleName} onChange={set("middleName")} /></Field>
        <Field label="Last name"><input className={input} value={value.lastName} onChange={set("lastName")} /></Field>
        <Field label="Preferred name"><input className={input} value={value.preferredName} onChange={set("preferredName")} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <YesNo label="U.S. citizen?" name={role + "-citizen"} value={value.citizen} onChange={(v) => onChange({ ...value, citizen: v })} />
        <Field label="Marital status">
          <select className={input} value={value.maritalStatus} onChange={set("maritalStatus")}>
            <option value="">Select…</option>
            {maritalStatuses.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Date of birth"><input type="date" className={input} value={value.dob} onChange={set("dob")} /></Field>
      </div>
      <AddressFields prefix="Home address" value={value.homeAddress} onChange={(a) => onChange({ ...value, homeAddress: a })} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={value.mailingSameAsHome} onChange={(e) => onChange({ ...value, mailingSameAsHome: e.target.checked })} />
        Mailing address is the same as home
      </label>
      {!value.mailingSameAsHome && <AddressFields prefix="Mailing address" value={value.mailingAddress} onChange={(a) => onChange({ ...value, mailingAddress: a })} />}
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Home phone"><input type="tel" className={input} value={value.homePhone} onChange={set("homePhone")} /></Field>
        <Field label="Work phone"><input type="tel" className={input} value={value.workPhone} onChange={set("workPhone")} /></Field>
        <Field label="Cell phone"><input type="tel" className={input} value={value.cellPhone} onChange={set("cellPhone")} /></Field>
        <Field label="Email"><input type="email" className={input} value={value.email} onChange={set("email")} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Employer name"><input className={input} value={value.employer} onChange={set("employer")} /></Field>
        <Field label="Job title"><input className={input} value={value.jobTitle} onChange={set("jobTitle")} /></Field>
      </div>
      <AddressFields prefix={"Work address (" + who + ")"} value={value.workAddress} onChange={(a) => onChange({ ...value, workAddress: a })} />
    </div>
  );
}

export function PersonalClient(props: {
  householdId: string;
  sensitiveEnabled: boolean;
  nextHref: string;
  maritalStatuses: string[];
  primary: PersonV;
  primarySsnMasked: string | null;
  spouse: PersonV | null;
  spouseSsnMasked: string | null;
  children: ChildV[];
  beneficiaries: BeneficiaryV[];
}) {
  const router = useRouter();
  const [primary, setPrimary] = useState(props.primary);
  const spouseOnFile = Boolean(props.spouse);
  const [hasSpouse, setHasSpouse] = useState(spouseOnFile);
  const [spouse, setSpouse] = useState<PersonV>(props.spouse || EMPTY_PERSON);
  const [children, setChildren] = useState<ChildV[]>(
    Array.from({ length: 4 }, (_, i) => props.children[i] || { name: "", dob: "", maritalStatus: "", citizen: "" })
  );
  const [bens, setBens] = useState<(BeneficiaryV & { ssn: string; replace: boolean })[]>(
    Array.from({ length: 5 }, (_, i) => ({
      ...(props.beneficiaries[i] || { id: "", fullName: "", relationship: "", percent: "", designation: "primary", perStirpes: "", ssnMasked: null }),
      ssn: "",
      replace: false
    }))
  );
  const [msg, setMsg] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const setChild = (i: number, patch: Partial<ChildV>) => setChildren((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setBen = (i: number, patch: Partial<(typeof bens)[number]>) => setBens((b) => b.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function save(go: boolean) {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/households/" + props.householdId + "/personal", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hasSpouse,
        clients: { PRIMARY: primary, ...(hasSpouse ? { SPOUSE: spouse } : {}) },
        children,
        beneficiaries: bens
          .filter((b) => b.fullName.trim())
          .map((b) => ({ id: b.id, fullName: b.fullName, relationship: b.relationship, percent: Number(b.percent) || 0, designation: b.designation, perStirpes: b.perStirpes, ...(props.sensitiveEnabled && b.ssn ? { ssn: b.ssn } : {}) }))
      })
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg(json.error || "Could not save.");
    // Beneficiary SSN inputs are cleared; only the masked last 4 come back.
    let k = 0;
    setBens((b) =>
      b.map((x) => {
        if (!x.fullName.trim()) return x;
        const r = json.beneficiaries[k++];
        return { ...x, id: r?.id || x.id, ssnMasked: r?.ssnMasked ?? x.ssnMasked, ssn: "", replace: false };
      })
    );
    setMissing(json.missing || []);
    setMsg(json.complete ? "Saved. Demographic information is complete." : "Saved. Still needed before this section is complete:");
    if (go && json.complete) router.push(props.nextHref);
    else router.refresh();
  }

  const box = "bg-white border border-slate-200 rounded-lg p-5 space-y-4";
  return (
    <div className="space-y-6">
      <section className={box} aria-labelledby="h-client">
        <h2 id="h-client" className="text-lg font-semibold text-brand-primary">Client</h2>
        <PersonForm who="client" role="PRIMARY" value={primary} onChange={setPrimary} maritalStatuses={props.maritalStatuses} />
        {props.sensitiveEnabled ? (
          <SsnField householdId={props.householdId} role="PRIMARY" label="Social Security number" initialMasked={props.primarySsnMasked} />
        ) : (
          <SensitivePlaceholder label="Social Security number" masked="•••-••-0000" testId="ssn-primary-placeholder" />
        )}
      </section>

      <section className={box} aria-labelledby="h-spouse">
        <h2 id="h-spouse" className="text-lg font-semibold text-brand-primary">Spouse</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hasSpouse} disabled={spouseOnFile} onChange={(e) => setHasSpouse(e.target.checked)} data-testid="has-spouse" />
          I have a spouse or partner to include {spouseOnFile && <span className="text-xs text-slate-500">(on file)</span>}
        </label>
        {hasSpouse && <PersonForm who="spouse" role="SPOUSE" value={spouse} onChange={setSpouse} maritalStatuses={props.maritalStatuses} />}
        {hasSpouse && !props.sensitiveEnabled && <SensitivePlaceholder label="Spouse's Social Security number" masked="•••-••-0000" testId="ssn-spouse-placeholder" />}
        {hasSpouse && props.sensitiveEnabled && spouseOnFile && (
          <SsnField householdId={props.householdId} role="SPOUSE" label="Spouse's Social Security number" initialMasked={props.spouseSsnMasked} />
        )}
        {hasSpouse && props.sensitiveEnabled && !spouseOnFile && <p className="text-xs text-slate-600">Save this page once to add your spouse, then enter the spouse&apos;s SSN here.</p>}
      </section>

      <section className={box} aria-labelledby="h-children">
        <h2 id="h-children" className="text-lg font-semibold text-brand-primary">Children</h2>
        <div className="space-y-3">
          {children.map((c, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-12 items-end" data-testid={"child-" + i}>
              <div className="sm:col-span-5"><Field label={"Child " + (i + 1) + " – full name"}><input className={input} value={c.name} onChange={(e) => setChild(i, { name: e.target.value })} /></Field></div>
              <div className="sm:col-span-3"><Field label="Date of birth"><input type="date" className={input} value={c.dob} onChange={(e) => setChild(i, { dob: e.target.value })} /></Field></div>
              <div className="sm:col-span-2">
                <Field label="Marital status">
                  <select className={input} value={c.maritalStatus} onChange={(e) => setChild(i, { maritalStatus: e.target.value })}>
                    <option value="">–</option><option value="S">Single</option><option value="M">Married</option>
                  </select>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="U.S. citizen">
                  <select className={input} value={c.citizen} onChange={(e) => setChild(i, { citizen: e.target.value })}>
                    <option value="">–</option><option value="Y">Yes</option><option value="N">No</option>
                  </select>
                </Field>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={box} aria-labelledby="h-bens">
        <h2 id="h-bens" className="text-lg font-semibold text-brand-primary">Beneficiaries</h2>
        <p className="text-xs text-slate-600">Primary beneficiaries must total 100%. Contingent beneficiaries, if any, must also total 100%. {props.sensitiveEnabled ? "SSNs are encrypted when saved; only the last 4 digits are shown back." : "SSNs are collected securely at launch; this demo shows placeholders only."}</p>
        <div className="space-y-4">
          {bens.map((b, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-12 items-end border-t border-slate-100 pt-3" data-testid={"beneficiary-" + i}>
              <div className="sm:col-span-4"><Field label={"Beneficiary " + (i + 1) + " – full name"}><input className={input} value={b.fullName} onChange={(e) => setBen(i, { fullName: e.target.value })} /></Field></div>
              <div className="sm:col-span-3"><Field label="Relationship"><input className={input} value={b.relationship} onChange={(e) => setBen(i, { relationship: e.target.value })} /></Field></div>
              <div className="sm:col-span-2"><Field label="Percent"><input type="number" min={0} max={100} className={input} value={b.percent} onChange={(e) => setBen(i, { percent: e.target.value })} /></Field></div>
              <div className="sm:col-span-3">
                <Field label="Primary / contingent">
                  <select className={input} value={b.designation} onChange={(e) => setBen(i, { designation: e.target.value })}>
                    <option value="primary">Primary</option><option value="contingent">Contingent</option>
                  </select>
                </Field>
              </div>
              <div className="sm:col-span-5">
                {!props.sensitiveEnabled ? (
                  <SensitivePlaceholder label="SSN" masked="•••-••-0000" testId={"ben-ssn-placeholder-" + i} />
                ) : (
                <>
                <span className={lbl}>SSN</span>
                {b.ssnMasked && !b.replace ? (
                  <div className="flex items-center gap-2 text-sm py-2">
                    <span data-testid={"ben-ssn-masked-" + i} className="font-mono">{b.ssnMasked}</span>
                    <ExampleTag />
                    <button type="button" className="text-xs underline text-brand-primary" onClick={() => setBen(i, { replace: true })}>Replace</button>
                  </div>
                ) : (
                  <input
                    type="password"
                    autoComplete="off"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="###-##-####"
                    aria-label={"Beneficiary " + (i + 1) + " SSN"}
                    className={input}
                    value={b.ssn}
                    onChange={(e) => setBen(i, { ssn: e.target.value })}
                  />
                )}
                </>
                )}
              </div>
              <div className="sm:col-span-4">
                <YesNo label="Per stirpes?" name={"ps-" + i} value={b.perStirpes} onChange={(v) => setBen(i, { perStirpes: v })} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm" data-testid="personal-msg">
          {msg && <p className="font-medium text-brand-primary">{msg}</p>}
          {missing.length > 0 && <ul className="list-disc ml-5 text-slate-700">{missing.map((m) => <li key={m}>{m}</li>)}</ul>}
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => save(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold">Save</button>
          <button type="button" disabled={busy} onClick={() => save(true)} className="rounded-md bg-brand-primary text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">
            {busy ? "Saving…" : "Save and continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
