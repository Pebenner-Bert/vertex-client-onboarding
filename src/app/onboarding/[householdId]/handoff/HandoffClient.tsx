"use client";
import { useState } from "react";

export function HandoffClient({
  householdId,
  alreadyCompleted
}: {
  householdId: string;
  alreadyCompleted: boolean;
}) {
  const [done, setDone] = useState(alreadyCompleted);
  const [refs, setRefs] = useState<{ jsonStorageRef: string; csvStorageRef: string; pdfStorageRef: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function runCompletion() {
    setLoading(true);
    try {
      const res = await fetch(`/api/households/${householdId}/handoff`, { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        setDone(true);
        setRefs(json.result);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
      <h1 className="text-xl font-bold text-brand-primary">Complete Onboarding</h1>
      <p className="text-sm text-slate-700">
        Finish the demo to create an example export of the information and documents entered. In the demo, nothing is sent to an advisor.
      </p>

      {!done ? (
        <button
          type="button"
          disabled={loading}
          onClick={runCompletion}
          className="rounded-md bg-brand-primary text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Creating demo export..." : "Finish Demo (create example export)"}
        </button>
      ) : (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-sm text-emerald-900">
          <p className="font-semibold">Demo Onboarding Complete</p>
          <p>
            Demo complete. In the demo, nothing is sent to an advisor; the export files below are written to demo mock storage only.
          </p>
          {refs && (
            <div className="text-xs text-slate-700 pt-2 space-y-1">
              <div>JSON Export: {refs.jsonStorageRef}</div>
              <div>CSV Export: {refs.csvStorageRef}</div>
              <div>Staff PDF Summary: {refs.pdfStorageRef}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
