import { PrismaClient } from "@prisma/client";
import { encryptField, getLast4 } from "../src/lib/crypto";
import { getChecklistForTier, getRetentionUntil, ONBOARDING_STEPS } from "../src/lib/constants";
import { writeAuditEvent } from "../src/lib/audit";

const prisma = new PrismaClient();

async function seedHousehold(params: {
  id: string;
  displayName: string;
  tier: "PLANNING" | "SIMPLE";
  primary: { firstName: string; lastName: string; email: string; ssn: string };
  spouse?: { firstName: string; lastName: string; email: string; ssn: string };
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
            address: "100 Example Way, Avon, OH 44011",
            employer: "Example Manufacturing Co.",
            ssnEncrypted: encryptField(params.primary.ssn),
            ssnLast4: getLast4(params.primary.ssn)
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
                  address: "100 Example Way, Avon, OH 44011",
                  employer: "Example Health Group",
                  ssnEncrypted: encryptField(params.spouse.ssn),
                  ssnLast4: getLast4(params.spouse.ssn)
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
            percentage: 100,
            ssnEncrypted: encryptField("000-00-0009"),
            ssnLast4: "0009"
          }
        ]
      },
      accounts: {
        create: [
          {
            accountType: "BANK",
            institution: "Demo National Bank",
            accountName: "Joint Checking",
            balanceEstimate: 45000,
            accountNumberEncrypted: encryptField("000123456789"),
            accountNumberLast4: "6789",
            routingNumberEncrypted: encryptField("000000000"),
            routingNumberLast4: "0000",
            isFundingAccount: true
          },
          {
            accountType: "QUALIFIED",
            institution: "Example Fidelity 401(k)",
            accountName: "Primary 401(k)",
            balanceEstimate: 620000,
            accountNumberEncrypted: encryptField("000987654321"),
            accountNumberLast4: "4321",
            isFundingAccount: false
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
    primary: { firstName: "Taylor", lastName: "Example", email: "taylor@example.com", ssn: "000-00-0001" },
    spouse: { firstName: "Morgan", lastName: "Example", email: "morgan@example.com", ssn: "000-00-0002" }
  });

  await seedHousehold({
    id: "demo-simple-01",
    displayName: "Casey Sample (Simple Tier)",
    tier: "SIMPLE",
    primary: { firstName: "Casey", lastName: "Sample", email: "casey@example.com", ssn: "000-00-0003" }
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
