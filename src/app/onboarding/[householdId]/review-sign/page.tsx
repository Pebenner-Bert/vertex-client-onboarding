import { ExampleTag } from "@/components/ExampleTag";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { maskLast4 } from "@/lib/crypto";
import { ReviewSignClient } from "./ReviewSignClient";

export const dynamic = "force-dynamic";

export default async function ReviewSignPage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true, clients: true, accounts: true, documents: true }
  });
  if (!household) return notFound();

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="reviewSign" progress={household.stepProgress} />
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h1 className="text-xl font-bold text-brand-primary">Review Your Information</h1>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="font-semibold">Clients (example data, masked on screen)</span>
              <Link href={`/onboarding/${household.id}/identity`} className="text-brand-primary underline text-xs">Edit</Link>
            </div>
            {household.clients.map((c) => (
              <p key={c.id} className="text-slate-700">
                {c.role}: {c.firstName} {c.lastName}<ExampleTag /> | SSN: {maskLast4(c.ssnLast4, "•••-••-")}<ExampleTag /> | ID: {maskLast4(c.idNumberLast4)}{c.idNumberLast4 ? <ExampleTag /> : null}
              </p>
            ))}

            <div className="flex items-center justify-between border-b pb-2 pt-3">
              <span className="font-semibold">Accounts</span>
              <Link href={`/onboarding/${household.id}/fact-finder`} className="text-brand-primary underline text-xs">Edit</Link>
            </div>
            {household.accounts.map((a) => (
              <p key={a.id} className="text-slate-700">
                {a.accountType}: {a.institution} – {a.accountName} ({maskLast4(a.accountNumberLast4)})<ExampleTag />
              </p>
            ))}

            <div className="flex items-center justify-between border-b pb-2 pt-3">
              <span className="font-semibold">Documents</span>
              <Link href={`/onboarding/${household.id}/documents`} className="text-brand-primary underline text-xs">Edit</Link>
            </div>
            <p className="text-slate-700">
              {household.documents.filter((d) => d.status !== "missing").length} of {household.documents.length} checklist items uploaded.
            </p>
          </div>
        </div>

        <ReviewSignClient householdId={household.id} />
      </div>
    </div>
  );
}
