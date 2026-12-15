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
        Finalize your onboarding submission to package your collected information and documents for your Vertex Planning Partners advisory team.
      </p>

      {!done ? (
        <button
          type="button"
          disabled={loading}
          onClick={runCompletion}
          className="rounded-md bg-brand-primary text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Packaging Submission..." : "Submit Onboarding Package"}
        </button>
      ) : (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-sm text-emerald-900">
          <p className="font-semibold">Onboarding Information Submitted</p>
          <p>
            Thank you. Your Vertex Planning Partners advisor has received your onboarding package and will follow up with next steps.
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
