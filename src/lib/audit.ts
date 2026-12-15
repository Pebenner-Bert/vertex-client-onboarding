import crypto from "crypto";
import { prisma } from "./prisma";
import { getRetentionUntil } from "./constants";

export type AuditActor = "client" | "staff" | "system";

export interface WriteAuditInput {
  actor: AuditActor;
  householdId?: string | null;
  action: string;
  step?: string | null;
  details?: Record<string, unknown>;
}

const SENSITIVE_KEYS = ["ssn", "idnumber", "accountnumber", "routingnumber", "password"];

function sanitizeDetails(details: Record<string, unknown> = {}): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(details)) {
    const lower = k.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => lower.includes(s))) {
      clean[k] = "[REDACTED]";
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function computeEventHash(payload: {
  timestampUtc: string;
  actor: string;
  householdId: string | null;
  action: string;
  step: string | null;
  detailsJson: string;
  prevHash: string;
}): string {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export async function writeAuditEvent(input: WriteAuditInput) {
  const timestampUtc = new Date();
  const detailsJson = JSON.stringify(sanitizeDetails(input.details));
  const retentionUntil = getRetentionUntil(timestampUtc);

  return prisma.$transaction(async (tx) => {
    // Serialize writers so concurrent requests cannot fork the hash chain (Postgres advisory lock,
    // released automatically at the end of this transaction).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(204211)`;
    const latest = await tx.auditEvent.findFirst({
      orderBy: [{ timestampUtc: "desc" }, { id: "desc" }],
      select: { eventHash: true }
    });
    const prevHash = latest?.eventHash ?? "GENESIS";
    const eventHash = computeEventHash({
      timestampUtc: timestampUtc.toISOString(),
      actor: input.actor,
      householdId: input.householdId ?? null,
      action: input.action,
      step: input.step ?? null,
      detailsJson,
      prevHash
    });

    return tx.auditEvent.create({
      data: {
        timestampUtc,
        actor: input.actor,
        householdId: input.householdId ?? null,
        action: input.action,
        step: input.step ?? null,
        detailsJson,
        prevHash,
        eventHash,
        retentionUntil
      }
    });
  });
}

export async function logAiDraftedText(params: {
  householdId?: string;
  step: string;
  textVersion: string;
  contentHash: string;
}) {
  return writeAuditEvent({
    actor: "system",
    householdId: params.householdId,
    action: "AI_DRAFTED_TEXT_SHOWN",
    step: params.step,
    details: {
      textVersion: params.textVersion,
      contentHash: params.contentHash
    }
  });
}

export async function verifyAuditHashChain(): Promise<{ valid: boolean; checked: number; brokenAtId?: string }> {
  const events = await prisma.auditEvent.findMany({
    orderBy: [{ timestampUtc: "asc" }, { id: "asc" }]
  });
  let expectedPrev = "GENESIS";
  for (const ev of events) {
    if (ev.prevHash !== expectedPrev) {
      return { valid: false, checked: events.length, brokenAtId: ev.id };
    }
    const recomputed = computeEventHash({
      timestampUtc: ev.timestampUtc.toISOString(),
      actor: ev.actor,
      householdId: ev.householdId,
      action: ev.action,
      step: ev.step,
      detailsJson: ev.detailsJson,
      prevHash: ev.prevHash
    });
    if (recomputed !== ev.eventHash) {
      return { valid: false, checked: events.length, brokenAtId: ev.id };
    }
    expectedPrev = ev.eventHash;
  }
  return { valid: true, checked: events.length };
}

export function isWithinRetention(retentionUntil: Date): boolean {
  return new Date() < new Date(retentionUntil);
}
