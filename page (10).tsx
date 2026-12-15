import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { maskLast4 } from "@/lib/crypto";
import { FactFinderClient } from "./FactFinderClient";

export const dynamic = "force-dynamic";

export default async function FactFinderPage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true, clients: true, accounts: true, beneficiaries: true }
  });
  if (!household) return notFound();

  const primary = household.clients.find((c) => c.role === "PRIMARY");
  const funding = household.accounts.find((a) => a.isFundingAccount);
  const firstBen = household.beneficiaries[0];

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="factFinder" progress={household.stepProgress} />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <FactFinderClient
          householdId={household.id}
          initialData={JSON.parse(household.factFinderJson || "{}")}
          maskedSsn={maskLast4(primary?.ssnLast4, "•••-••-")}
          maskedFundingAcct={maskLast4(funding?.accountNumberLast4)}
          maskedRouting={maskLast4(funding?.routingNumberLast4)}
          maskedBeneficiarySsn={maskLast4(firstBen?.ssnLast4, "•••-••-")}
        />
      </div>
    </div>
  );
}
