import { PrismaClient } from "@prisma/client";
import { getChecklistForTier, getRetentionUntil, ONBOARDING_STEPS } from "../src/lib/constants";
import { writeAuditEvent } from "../src/lib/audit";

const prisma = new PrismaClient();

async function seedHousehold(params: {
  id: string;
  displayName: string;
  tier: "PLANNING" | "SIMPLE";
  primary: { firstName: string; lastName: string; email: string };
  spouse?: { firstName: string; lastName: string; email: string };
}) {
  const retentionUntil = getRetentionUntil();
  const existing = await prisma.household.findUnique({ where: { id: params.id } });
  if (existing) return;

  await prisma.household.create({
    data: {
      id: params.id,
      displayName: params.displayName,
      tier: params.tier,
      retentionUntil,
      clients: {
        create: [
          {
            role: "PRIMARY",
            firstName: params.primary.firstName,
            lastName: params.primary.lastName,
            dob: "1978-04-15",
            email: params.primary.email,
            phone: "555-010-0101",
            address: "100 Example Street, Example City, OH 00000",
            employer: "Example Manufacturing Co."
          },
          ...(params.spouse
            ? [
                {
                  role: "SPOUSE",
                  firstName: params.spouse.firstName,
                  lastName: params.spouse.lastName,
                  dob: "1980-09-22",
                  email: params.spouse.email,
                  phone: "555-010-0102",
                  address: "100 Example Street, Example City, OH 00000",
                  employer: "Example Health Group"
                }
              ]
            : [])
        ]
      },
      beneficiaries: {
        create: [
          {
            fullName: "Jordan Example",
            relationship: "Child",
            percentage: 100
          }
        ]
      },
      documents: {
        create: getChecklistForTier(params.tier).map((item) => ({
          docType: item.docType,
          label: item.label,
          required: item.required,
          status: "missing",
          retentionUntil
        }))
      },
      stepProgress: {
        create: ONBOARDING_STEPS.map((s) => ({
          step: s.key,
          status: s.key === "welcome" ? "complete" : "not_started",
          completedAt: s.key === "welcome" ? new Date() : null
        }))
      }
    }
  });

  await writeAuditEvent({
    actor: "system",
    householdId: params.id,
    action: "HOUSEHOLD_SEEDED",
    step: "welcome",
    details: { tier: params.tier, demo: true }
  });
}

async function main() {
  await seedHousehold({
    id: "demo-planning-01",
    displayName: "Taylor & Morgan Example (Planning Tier)",
    tier: "PLANNING",
    primary: { firstName: "Taylor", lastName: "Example", email: "taylor@example.com" },
    spouse: { firstName: "Morgan", lastName: "Example", email: "morgan@example.com" }
  });

  await seedHousehold({
    id: "demo-simple-01",
    displayName: "Casey Sample (Simple Tier)",
    tier: "SIMPLE",
    primary: { firstName: "Casey", lastName: "Sample", email: "casey@example.com" }
  });

  console.log("Seeded two demo households.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
