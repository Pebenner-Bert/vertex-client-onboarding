import { isChecklistDoc, isStatementDoc } from "@/lib/accounts";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { DocumentsClient } from "./DocumentsClient";

export const dynamic = "force-dynamic";

export default async function DocumentsPage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true, documents: { orderBy: { required: "desc" } } }
  });
  if (!household) return notFound();

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="documents" progress={household.stepProgress} />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <DocumentsClient householdId={household.id} initialDocs={household.documents.filter(isChecklistDoc)} statementCount={household.documents.filter((d) => isStatementDoc(d) && d.status !== "missing").length} />
      </div>
    </div>
  );
}
