"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReviewSignClient({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [signingMethod, setSigningMethod] = useState<"demo" | "docusign">("docusign");
  const [typedName, setTypedName] = useState("");
  const [attested, setAttested] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSign(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/households/${householdId}/review-sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ typedName, attested, signingMethod })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Signing failed.");
        return;
      }
      router.push(`/onboarding/${householdId}/handoff`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSign} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
      <h2 className="text-lg font-semibold text-brand-primary">Client Advisory Agreement &amp; Signature</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={`cursor-pointer rounded-md border p-3 text-sm ${signingMethod === "docusign" ? "border-brand-primary bg-slate-50 font-semibold" : "border-slate-200"}`}>
          <input type="radio" name="signingMethod" value="docusign" checked={signingMethod === "docusign"} onChange={() => setSigningMethod("docusign")} className="mr-2" />
          DocuSign (not connected in demo; DemoSigner is used)
          <p className="text-xs font-normal text-slate-600 mt-1">Production option (uses DemoSigner fallback while DEMO_MODE=true).</p>
        </label>
        <label className={`cursor-pointer rounded-md border p-3 text-sm ${signingMethod === "demo" ? "border-brand-primary bg-slate-50 font-semibold" : "border-slate-200"}`}>
          <input type="radio" name="signingMethod" value="demo" checked={signingMethod === "demo"} onChange={() => setSigningMethod("demo")} className="mr-2" />
          Demo Typed Attestation Only
          <p className="text-xs font-normal text-slate-600 mt-1">Generates a PDF marked &quot;DEMO – NOT A SIGNED DOCUMENT&quot;.</p>
        </label>
      </div>

      <input
        required
        placeholder="Type your full legal name"
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        value={typedName}
        onChange={(e) => setTypedName(e.target.value)}
      />
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" required checked={attested} onChange={(e) => setAttested(e.target.checked)} className="mt-1" />
        <span>I confirm that the information shown above is accurate and I am ready to sign the client advisory agreement.</span>
      </label>
      {error && <p className="text-xs text-red-700">{error}</p>}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-brand-primary text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
        >
          {submitting ? "Processing..." : signingMethod === "docusign" ? "Continue with DocuSign (Demo)" : "Sign & Continue to Completion"}
        </button>
      </div>
    </form>
  );
}
