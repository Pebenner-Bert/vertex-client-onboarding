import { prisma } from "./prisma";
import { encryptField } from "./crypto";
import { isDemoMode } from "./constants";
import { writeAuditEvent } from "./audit";
import { sensitiveFieldsEnabled, SENSITIVE_DISABLED_ERROR } from "./sensitive";

export type SsnRole = "PRIMARY" | "SPOUSE";

// Accepts ###-##-#### or 9 digits. In non-demo mode also rejects numbers the SSA never issues
// (area 000, 666 or 900-999; group 00; serial 0000). Demo mode accepts the 000-00-000x test values,
// so the example data stays invalid by design.
export function parseSsn(raw: unknown): { digits: string } | { error: string } {
  const s = String(raw ?? "").trim();
  if (!/^(\d{3}-\d{2}-\d{4}|\d{9})$/.test(s)) {
    return { error: "Enter the SSN as ###-##-#### or 9 digits." };
  }
  const digits = s.replace(/-/g, "");
  if (!isDemoMode()) {
    const area = digits.slice(0, 3), group = digits.slice(3, 5), serial = digits.slice(5);
    if (area === "000" || area === "666" || area[0] === "9" || group === "00" || serial === "0000") {
      return { error: "That is not a valid SSN." };
    }
  }
  return { digits };
}

export function maskSsnLast4(last4: string | null | undefined): string | null {
  return last4 ? `•••-••-${last4}` : null;
}

// The spouse / co-client is the household's first non-primary client row. If there is none,
// nothing is created (the spouse SSN is refused) and the UI shows no spouse field.
export async function findClientForRole(householdId: string, role: SsnRole) {
  const clients = await prisma.client.findMany({ where: { householdId }, orderBy: { createdAt: "asc" } });
  return role === "PRIMARY" ? clients.find((c) => c.role === "PRIMARY") : clients.find((c) => c.role !== "PRIMARY");
}

// Encrypts the SSN into the client's existing ssnEncrypted / ssnLast4 columns. Returns only the mask.
// The full value is never logged, audited, returned or written anywhere else.
export async function saveClientSsn(
  householdId: string,
  role: SsnRole,
  raw: unknown
): Promise<{ masked: string } | { error: string; status: number }> {
  if (!sensitiveFieldsEnabled()) return { error: SENSITIVE_DISABLED_ERROR, status: 403 }; // defense in depth
  const parsed = parseSsn(raw);
  if ("error" in parsed) return { error: parsed.error, status: 400 };
  const client = await findClientForRole(householdId, role);
  if (!client) {
    return { error: role === "SPOUSE" ? "This household has no spouse or co-client on file." : "Primary client not found.", status: 404 };
  }
  const last4 = parsed.digits.slice(-4);
  await prisma.client.update({
    where: { id: client.id },
    data: { ssnEncrypted: encryptField(parsed.digits), ssnLast4: last4 }
  });
  await writeAuditEvent({
    actor: "client",
    householdId,
    action: "SSN_UPDATED",
    step: "factFinder",
    details: { role } // never the value or its digits
  });
  return { masked: maskSsnLast4(last4)! };
}
