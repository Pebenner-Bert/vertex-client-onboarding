"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface DocItem {
  id: string;
  docType: string;
  label: string;
  required: boolean;
  status: string;
  fileName: string | null;
}

export function DocumentsClient({
  householdId,
  initialDocs,
  statementCount
}: {
  householdId: string;
  initialDocs: DocItem[];
  statementCount: number;
}) {
  const router = useRouter();
  const [docs, setDocs] = useState<DocItem[]>(initialDocs);
  const [groupIdx, setGroupIdx] = useState(0);
  const [message, setMessage] = useState("");

  const groups = [
    {
      title: "Income & Tax Documents",
      items: docs.filter((d) => ["pay_stubs", "tax_returns_2yr"].includes(d.docType))
    },
    {
      title: "Insurance & Estate (Optional)",
      items: docs.filter((d) => !["pay_stubs", "tax_returns_2yr"].includes(d.docType))
    }
  ].filter((g) => g.items.length > 0);

  const currentGroup = groups[groupIdx] || groups[0] || { title: "Documents", items: [] as DocItem[] };

  async function handleUpload(docType: string, file: File | null) {
    if (!file) return;
    setMessage("");
    const formData = new FormData();
    formData.append("docType", docType);
    formData.append("file", file);

    const res = await fetch(`/api/households/${householdId}/documents`, {
      method: "POST",
      body: formData
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error || "Upload failed.");
      return;
    }
    setDocs((prev) =>
      prev.map((d) => (d.docType === docType ? { ...d, status: "uploaded", fileName: file.name } : d))
    );
    setMessage(`Uploaded ${file.name} to demo mock storage.`);
    router.refresh();
  }

  function handleNext() {
    if (groups.length > 0 && groupIdx < groups.length - 1) {
      setGroupIdx(groupIdx + 1);
      setMessage("");
    } else {
      router.push(`/onboarding/${householdId}/identity`);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div data-testid="statements-summary" className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        <span className="font-semibold">Account statements:</span> {statementCount} added in the Fact Finder.{" "}
        {statementCount > 0
          ? "They count toward your documents, so they aren't requested again here."
          : <>At least one is needed. <a className="text-brand-primary underline" href={`/onboarding/${householdId}/fact-finder`}>Add statements in the Fact Finder</a>.</>}
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-slate-600">No other documents are needed for this household.</p>
      ) : (
      <div className="text-xs text-slate-600">
        Document Group {groupIdx + 1} of {groups.length}
      </div>
      )}
      <div className={groups.length === 0 ? "hidden" : ""}>
        <h1 className="text-xl font-bold text-brand-primary">{currentGroup.title}</h1>
        <p className="text-sm text-slate-600 mt-1">
          Accepted formats: PDF, JPG, PNG up to 20 MB. Upload what you have now—you can always replace files later.
        </p>
        {message && <p className="mt-2 text-sm text-brand-primary font-medium">{message}</p>}
      </div>

      <div className={groups.length === 0 ? "hidden" : "divide-y divide-slate-200 border border-slate-200 rounded-md"}>
        {currentGroup.items.map((d) => (
          <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-900">
                {d.label}{" "}
                <span className="text-xs font-normal text-slate-500">
                  ({d.required ? "Required" : "Optional"})
                </span>
              </div>
              {d.docType === "bank_statement_or_voided_check" && (
                <div className="text-xs text-slate-600">Recommended, not required</div>
              )}
              <div className="text-xs mt-1 text-slate-600">
                Status: <span className="font-semibold uppercase">{d.status}</span>
                {d.fileName ? ` (${d.fileName})` : ""}
              </div>
            </div>
            <label className="cursor-pointer inline-block rounded-md border border-brand-primary px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-slate-50">
              {d.status === "missing" ? "Upload File" : "Replace File"}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => handleUpload(d.docType, e.target.files?.[0] || null)}
              />
            </label>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={groupIdx === 0}
          onClick={() => setGroupIdx(Math.max(0, groupIdx - 1))}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="rounded-md bg-brand-primary text-white px-5 py-2 text-sm font-semibold hover:opacity-90"
        >
          {groupIdx >= groups.length - 1 ? "Continue to Identity" : "Next Document Group"}
        </button>
      </div>
    </div>
  );
}
