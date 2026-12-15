import crypto from "crypto";
import { isDemoMode } from "./constants";

// Demo-only fallback so a DEMO_MODE preview builds and runs without new secrets.
// It is derived from a public string, protects nothing, and is never used when DEMO_MODE=false.
const DEMO_ONLY_KEY_SEED = "vertex-onboarding-demo-only-key-EXAMPLE-not-secret";

const ALGORITHM = "aes-256-gcm";

function getKey(): Buffer {
  const raw = process.env.FIELD_ENCRYPTION_KEY;
  if ((!raw || raw.length < 32) && isDemoMode()) {
    return crypto.createHash("sha256").update(DEMO_ONLY_KEY_SEED).digest();
  }
  if (!raw || raw.length < 32) {
    throw new Error("FIELD_ENCRYPTION_KEY must be set (64 hex chars for 32 bytes).");
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptField(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptField(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted field format.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final()
  ]);
  return decrypted.toString("utf8");
}

export function getLast4(value: string): string {
  const digits = value.replace(/[^0-9A-Za-z]/g, "");
  return digits.slice(-4);
}

export function maskLast4(last4?: string | null, prefix = "••••"): string {
  if (!last4) return "Not provided";
  return `${prefix}${last4}`;
}

export function sha256Buffer(buf: Buffer | string): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}
