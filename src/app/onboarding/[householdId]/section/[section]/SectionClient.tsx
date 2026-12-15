"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExampleTag } from "@/components/ExampleTag";
import { SensitivePlaceholder } from "@/components/SensitivePlaceholder";

const input = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white";
const lbl = "block text-xs font-medium text-slate-700 mb-1";

export function NotApplicableToggle({ householdId, section, initial }: { householdId: string; section: string; initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  async function toggle(v: boolean) {
    setOn(v);
    await fetch("/api/households/" + householdId + "/sections", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section, notApplicable: v })
    });
    router.refresh();
  }
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} data-testid="not-applicable" />
      Not applicable to me
    </label>
  );
}

export interface SlotView { docType: string; label: string; required: boolean; fileName: string | null; placeholder?: boolean }

export function SlotUploads({ householdId, slots }: { householdId: string; slots: SlotView[] }) {
  const router = useRouter();
  const [state, setState] = useState(slots);
  const [msg, setMsg] = useState<Record<string, string>>({});
  async function upload(docType: string, file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.append("docType", docType);
    fd.append("file", file);
    setMsg((m) => ({ ...m, [docType]: "Uploading…" }));
    const res = await fetch("/api/households/" + householdId + "/documents", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) return setMsg((m) => ({ ...m, [docType]: json.error || "Upload failed." }));
    setState((s) => s.map((x) => (x.docType === docType ? { ...x, fileName: file.name } : x)));
    setMsg((m) => ({ ...m, [docType]: "Uploaded to demo mock storage." }));
    router.refresh();
  }
  return (
    <ul className="divide-y divide-slate-200 border border-slate-200 rounded-md bg-white">
      {state.map((s) => s.placeholder ? (
        <li key={s.docType} className="p-3" data-slot={s.docType} data-sensitive-placeholder>
          <div className="text-sm font-medium text-slate-900">{s.label} <ExampleTag /></div>
          <div className="mt-1 flex items-center gap-2">
            <input type="file" disabled aria-label={s.label + " (demo placeholder)"} className="text-xs opacity-50" />
          </div>
          <p className="text-xs text-slate-500">Collected securely at launch — demo placeholder. Not required in the demo.</p>
        </li>
      ) : (
        <li key={s.docType} className="p-3 flex flex-wrap items-center justify-between gap-3" data-slot={s.docType}>
          <div className="text-sm">
            <div className="font-medium text-slate-900">
              {s.label} {s.required && <span className="text-xs font-normal text-red-700">(required)</span>}
            </div>
            <div className="text-xs text-slate-600">
              {s.fileName ? <span className="text-emerald-800">Received: {s.fileName}</span> : "Not uploaded"}
              {msg[s.docType] && <span className="ml-2 text-brand-primary">{msg[s.docType]}</span>}
            </div>
          </div>
          <label className="text-xs">
            <span className="sr-only">Upload {s.label}</span>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label={"Upload " + s.label} onChange={(e) => upload(s.docType, e.target.files?.[0])} />
          </label>
        </li>
      ))}
    </ul>
  );
}

export interface FundingView { id: string; bankName: string; namesOnAccount: string; kind: string; routingMasked: string | null; accountMasked: string | null }

function FundingForm({ idx, value, onChange, sensitiveEnabled }: { sensitiveEnabled: boolean; idx: number; value: FundingView & { routing: string; account: string; replace: boolean }; onChange: (v: Partial<FundingView & { routing: string; account: string; replace: boolean }>) => void }) {
  const masked = value.routingMasked && value.accountMasked && !value.replace;
  const numbers = !sensitiveEnabled ? (
    <div className="grid gap-3 sm:grid-cols-2">
      <SensitivePlaceholder label="Routing number" masked="•••••0000" testId={"routing-placeholder-" + idx} />
      <SensitivePlaceholder label="Account number" masked="••••0000" testId={"account-placeholder-" + idx} />
    </div>
  ) : null;
  return (
    <div className="space-y-3" data-testid={"funding-" + idx}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className={lbl}>Bank name</span><input className={input} value={value.bankName} onChange={(e) => onChange({ bankName: e.target.value })} /></label>
        <label><span className={lbl}>Exact name(s) on account</span><input className={input} value={value.namesOnAccount} onChange={(e) => onChange({ namesOnAccount: e.target.value })} /></label>
      </div>
      <fieldset>
        <legend className={lbl}>Account type</legend>
        <div className="flex gap-4 text-sm">
          {["checking", "savings"].map((k) => (
            <label key={k} className="flex items-center gap-1"><input type="radio" name={"kind-" + idx} checked={value.kind === k} onChange={() => onChange({ kind: k })} /> {k === "checking" ? "Checking" : "Savings"}</label>
          ))}
        </div>
      </fieldset>
      {numbers ? numbers : masked ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>Routing <span className="font-mono" data-testid={"routing-masked-" + idx}>{value.routingMasked}</span></span>
          <span>Account <span className="font-mono" data-testid={"account-masked-" + idx}>{value.accountMasked}</span></span>
          <ExampleTag />
          <button type="button" className="text-xs underline text-brand-primary" onClick={() => onChange({ replace: true })}>Replace numbers</button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className={lbl}>Routing number</span><input type="password" autoComplete="off" inputMode="numeric" maxLength={9} className={input} value={value.routing} onChange={(e) => onChange({ routing: e.target.value })} aria-label={"Routing number " + (idx + 1)} /></label>
          <label><span className={lbl}>Account number</span><input type="password" autoComplete="off" inputMode="numeric" maxLength={17} className={input} value={value.account} onChange={(e) => onChange({ account: e.target.value })} aria-label={"Account number " + (idx + 1)} /></label>
        </div>
      )}
    </div>
  );
}

export function FundingAccounts({ householdId, initial, sensitiveEnabled }: { householdId: string; initial: FundingView[]; sensitiveEnabled: boolean }) {
  const router = useRouter();
  const blank: FundingView = { id: "", bankName: "", namesOnAccount: "", kind: "", routingMasked: null, accountMasked: null };
  const [rows, setRows] = useState(
    [initial[0] || blank, initial[1] || blank].map((r) => ({ ...r, routing: "", account: "", replace: false }))
  );
  const [second, setSecond] = useState(Boolean(initial[1]));
  const [msg, setMsg] = useState("");
  const set = (i: number) => (patch: object) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  async function save() {
    setMsg("");
    const res = await fetch("/api/households/" + householdId + "/bank", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accounts: rows.slice(0, second ? 2 : 1).map((r) => ({ id: r.id || undefined, bankName: r.bankName, namesOnAccount: r.namesOnAccount, kind: r.kind, ...(sensitiveEnabled ? { routing: r.routing, account: r.account } : {}) }))
      })
    });
    const json = await res.json();
    if (!res.ok) return setMsg(json.error || "Could not save.");
    setRows((r) => r.map((x, i) => (json.accounts[i] ? { ...x, ...json.accounts[i], routing: "", account: "", replace: false } : x)));
    setMsg(sensitiveEnabled ? "Saved. Numbers are encrypted; only the last 4 digits are shown." : "Saved. Routing and account numbers are collected securely at launch.");
    router.refresh();
  }
  return (
    <div className="space-y-4">
      <FundingForm idx={0} value={rows[0]} onChange={set(0)} sensitiveEnabled={sensitiveEnabled} />
      {second ? (
        <div className="border-t border-slate-200 pt-4">
          <div className="text-sm font-semibold text-slate-900 mb-2">Additional bank account (optional)</div>
          <FundingForm idx={1} value={rows[1]} onChange={set(1)} sensitiveEnabled={sensitiveEnabled} />
        </div>
      ) : (
        <button type="button" className="text-sm underline text-brand-primary" onClick={() => setSecond(true)}>+ Add another bank account</button>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-brand-primary font-medium" data-testid="funding-msg">{msg}</p>
        <button type="button" onClick={save} className="rounded-md bg-brand-primary text-white px-4 py-2 text-sm font-semibold">Save bank account</button>
      </div>
    </div>
  );
}
