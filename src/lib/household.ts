import { prisma } from "./prisma";
import { readJson } from "./personal";

export async function loadHousehold(id: string) {
  return prisma.household.findUnique({
    where: { id },
    include: {
      clients: { orderBy: { createdAt: "asc" } },
      documents: true,
      accounts: true,
      stepProgress: true,
      beneficiaries: true,
      children: true
    }
  });
}

// Read-modify-write of factFinderJson; callers pass only server-built, sanitized values.
export async function updateFactFinderJson(id: string, patch: (json: Record<string, unknown>) => Record<string, unknown>) {
  const h = await prisma.household.findUnique({ where: { id }, select: { factFinderJson: true } });
  if (!h) return false;
  await prisma.household.update({ where: { id }, data: { factFinderJson: JSON.stringify(patch(readJson(h.factFinderJson))) } });
  return true;
}
