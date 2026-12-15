"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export interface StatementItem {
  accountId: string;
  nickname: string;
  tags: string[];
  fileName: string | null;
}

export function AccountStatementsClient({
  householdId,
  section,
  tagOptions,
  initialStatements
}: {
  householdId: string;
  section: string;
  tagOptions: string[];
  initialStatements: StatementItem[];
}) {
  const router = useRouter();
  const [statements, setStatements] = useState<StatementItem[]>(initialStatements);
  const [file, setFile] = useState<File | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  function toggle(tag: string) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  async function addAccount() {
    if (!file) return setMessage("Choose the statement file first.");
    if (tags.length === 0) return setMessage("Pick at least one account-type tag.");
    setBusy(true);
    setMessage("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("nickname", nickname);
    fd.append("section", section);
    tags.forEach((t) => fd.append("tags", t));
    const res = await fetch(`/api/households/${householdId}/accounts`, { method: "POST", body: fd });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setMessage(json.error || "Upload failed.");
    setStatements((prev) => [...prev, json.statement]);
    setFile(null);
    setTags([]);
    setNickname("");
    setFileKey((k) => k + 1);
    setMessage(`Added ${json.statement.fileName} to demo mock storage.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        For each account, upload a recent statement and tag what kind of account it is. Add as many as you need.
        Account numbers and balances stay on the statement; don&apos;t type them here.
      </p>

      <div data-testid="statement-list" className="divide-y divide-slate-200 border border-slate-200 rounded-md">
        {statements.length === 0 && <p className="p-3 text-sm text-slate-500">No accounts added yet.</p>}
        {statements.map((s) => (
          <div key={s.accountId} className="p-3 text-sm">
            <div className="font-medium text-slate-900">{s.nickname || "Account"} <span className="text-xs font-normal text-slate-500">({s.fileName})</span></div>
            <div className="mt-1 flex flex-wrap gap-1">
              {s.tags.map((t) => (
                <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-brand-primary">{t}</span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-900">Add an account</div>
        <input
          key={fileKey}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          aria-label="Account statement file"
          className="block text-sm"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <div>
          <div className="text-xs text-slate-600 mb-1">Account type (pick one or more)</div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Account type tags">
            {tagOptions.map((t) => {
              const on = tags.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t)}
                  className={`rounded-full border px-3 py-1 text-xs ${on ? "border-brand-primary bg-brand-primary text-white" : "border-slate-300 bg-white text-slate-700"}`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>
        <input
          type="text"
          maxLength={60}
          placeholder="Nickname (optional, e.g. Joint checking)"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
        />
        <div className="flex items-center justify-between gap-3">
          {message ? <p className="text-sm text-brand-primary font-medium">{message}</p> : <span />}
          <button
            type="button"
            disabled={busy}
            onClick={addAccount}
            className="rounded-md bg-brand-primary text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {busy ? "Uploading..." : "Add account"}
          </button>
        </div>
      </div>
    </div>
  );
}
