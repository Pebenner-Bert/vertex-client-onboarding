import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StepTracker } from "@/components/StepTracker";
import { maskLast4 } from "@/lib/crypto";
import { IdentityClient } from "./IdentityClient";

export const dynamic = "force-dynamic";

export default async function IdentityPage({ params }: { params: { householdId: string } }) {
  const household = await prisma.household.findUnique({
    where: { id: params.householdId },
    include: { stepProgress: true, clients: true }
  });
  if (!household) return notFound();
  const primary = household.clients.find((c) => c.role === "PRIMARY");

  return (
    <div>
      <StepTracker householdId={household.id} currentStep="identity" progress={household.stepProgress} />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <IdentityClient
          householdId={household.id}
          initial={{
            firstName: primary?.firstName || "",
            lastName: primary?.lastName || "",
            dob: primary?.dob || "",
            address: primary?.address || "",
            idType: primary?.idType || "Driver's License",
            idIssuingState: primary?.idIssuingState || "OH",
            idExpiry: primary?.idExpiry || "2030-01-01",
            maskedId: maskLast4(primary?.idNumberLast4),
            kycStatus: primary?.kycStatus || "not_started"
          }}
        />
      </div>
    </div>
  );
}
