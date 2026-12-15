"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReviewConfirmClient({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/households/${householdId}/review-confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not confirm.");
        return;
      }
      router.push(`/onboarding/${householdId}/handoff`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleConfirm} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4" data-testid="confirm-form">
      <h2 className="text-lg font-semibold text-brand-primary">Confirm your information</h2>
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" required checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" data-testid="confirm-checkbox" />
        <span>I confirm the information above is accurate.</span>
      </label>
      {error && <p className="text-xs text-red-700">{error}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting || !confirmed}
          className="rounded-md bg-brand-primary text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {submitting ? "Submitting..." : "Confirm & Submit"}
        </button>
      </div>
    </form>
  );
}
