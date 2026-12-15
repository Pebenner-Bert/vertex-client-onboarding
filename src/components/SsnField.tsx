"use client";
import { useState } from "react";
import { ExampleTag } from "@/components/ExampleTag";

// Masked SSN entry. The browser only ever receives the masked last 4 ("•••-••-1234") from the server.
export function SsnField({
  householdId,
  role,
  label,
  initialMasked
}: {
  householdId: string;
  role: "PRIMARY" | "SPOUSE";
  label: string;
  initialMasked: string | null;
}) {
  const [masked, setMasked] = useState<string | null>(initialMasked);
  const [editing, setEditing] = useState(!initialMasked);
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const testId = role === "PRIMARY" ? "ssn-primary" : "ssn-spouse";

  async function save() {
    const v = value.trim();
    if (!/^(\d{3}-\d{2}-\d{4}|\d{9})$/.test(v)) {
      setError("Enter the SSN as ###-##-#### or 9 digits.");
      return;
    }
    setBusy(true);
    setError("");
    const res = await fetch(`/api/households/${householdId}/ssn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, ssn: v })
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    setValue(""); // never keep the full value in the page after submitting
    if (!res.ok) {
      setError(json.error || "Could not save.");
      return;
    }
    setMasked(json.masked);
    setEditing(false);
    setShow(false);
  }

  return (
    <div data-testid={testId} className="rounded-md border border-slate-200 p-3 space-y-2">
      <div className="text-sm font-medium text-slate-900">{label}</div>
      {!editing && masked ? (
        <div className="flex items-center gap-3 text-sm">
          <span>
            On file: <strong data-testid={testId + "-masked"}>{masked}</strong>
            <ExampleTag />
          </span>
          <button type="button" className="text-brand-primary underline text-xs" onClick={() => setEditing(true)}>
            Replace
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type={show ? "text" : "password"}
            autoComplete="off"
            inputMode="numeric"
            maxLength={11}
            placeholder="###-##-####"
            aria-label={label}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm w-44"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9-]/g, ""))}
          />
          <button type="button" className="text-xs text-slate-600 underline" onClick={() => setShow((s) => !s)}>
            {show ? "Hide" : "Show"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className="rounded-md bg-brand-primary text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save SSN"}
          </button>
          {masked && (
            <button type="button" className="text-xs text-slate-600 underline" onClick={() => { setEditing(false); setValue(""); setError(""); }}>
              Cancel
            </button>
          )}
        </div>
      )}
      {error && <p className="text-xs text-red-700">{error}</p>}
      <p className="text-xs text-slate-500">Encrypted when saved; only the last 4 digits are shown back.</p>
    </div>
  );
}
