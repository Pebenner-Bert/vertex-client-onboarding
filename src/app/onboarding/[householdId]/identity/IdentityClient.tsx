"use client";
import { ExampleTag } from "@/components/ExampleTag";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function IdentityClient({
  householdId,
  initial
}: {
  householdId: string;
  initial: {
    firstName: string;
    lastName: string;
    dob: string;
    address: string;
    idType: string;
    idIssuingState: string;
    idExpiry: string;
    maskedId: string;
    kycStatus: string;
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: initial.firstName,
    lastName: initial.lastName,
    dob: initial.dob,
    address: initial.address,
    idType: initial.idType || "Driver's License",
    idNumber: "",
    idIssuingState: initial.idIssuingState || "OH",
    idExpiry: initial.idExpiry || "2030-01-01"
  });
  const [statusMsg, setStatusMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    const res = await fetch(`/api/households/${householdId}/identity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    const json = await res.json();
    if (!res.ok) {
      setStatusMsg(json.error || "Verification failed.");
      return;
    }
    setStatusMsg(`Status: ${json.result.status} (${json.result.referenceId})`);
    router.push(`/onboarding/${householdId}/review-sign`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-brand-primary">Identity Details (Demo Check)</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter government-issued ID details (no photo upload required). In the demo, a mock checker records them for manual review; no real verification is performed. Current ID on file: <strong>{initial.maskedId}</strong>{initial.maskedId !== "Not provided" ? <ExampleTag /> : null} ({initial.kycStatus}).
        </p>
        <p className="text-xs text-slate-600 mt-1">
          Prefilled values are example data<ExampleTag />. ID numbers are masked on screen.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input required placeholder="Legal First Name" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
        <input required placeholder="Legal Last Name" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
        <input required type="date" placeholder="Date of Birth" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
        <input required placeholder="Residential Address" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })}>
          <option value="Driver's License">Driver&apos;s License</option>
          <option value="Passport">Passport</option>
          <option value="State ID">State ID</option>
        </select>
        <input required type="password" autoComplete="off" placeholder="Government ID Number (masked on screen)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
        <input required maxLength={2} placeholder="Issuing State (e.g. OH)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.idIssuingState} onChange={(e) => setForm({ ...form, idIssuingState: e.target.value.toUpperCase() })} />
        <input required type="date" placeholder="Expiration Date" className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.idExpiry} onChange={(e) => setForm({ ...form, idExpiry: e.target.value })} />
      </div>

      {statusMsg && <p className="text-sm text-brand-primary font-medium">{statusMsg}</p>}

      <div className="flex justify-end">
        <button type="submit" className="rounded-md bg-brand-primary text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90">
          Submit Identity &amp; Continue
        </button>
      </div>
    </form>
  );
}
