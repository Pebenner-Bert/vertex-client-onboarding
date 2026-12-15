import { buildStatements, isChecklistDoc } from "@/lib/accounts";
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
  const statements = buildStatements(household.accounts, household.documents);
  const checklist = household.documents.filter(isChecklistDoc);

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
              <span className="font-semibold">Accounts (statements &amp; tags)</span>
              <Link href={`/onboarding/${household.id}/fact-finder`} className="text-brand-primary underline text-xs">Edit</Link>
            </div>
            {statements.length === 0 && <p className="text-slate-500">No account statements added yet.</p>}
            {statements.map((st) => (
              <p key={st.accountId} className="text-slate-700">
                {st.nickname || "Account"}: {st.tags.join(", ")} <span className="text-xs text-slate-500">(statement: {st.fileName})</span>
              </p>
            ))}

            <div className="flex items-center justify-between border-b pb-2 pt-3">
              <span className="font-semibold">Documents</span>
              <Link href={`/onboarding/${household.id}/documents`} className="text-brand-primary underline text-xs">Edit</Link>
            </div>
            <p className="text-slate-700">
              {checklist.filter((d) => d.status !== "missing").length} of {checklist.length} other checklist items uploaded, plus {statements.length} account statement{statements.length === 1 ? "" : "s"}.
            </p>
          </div>
        </div>

        <ReviewSignClient householdId={household.id} />
      </div>
    </div>
  );
}
