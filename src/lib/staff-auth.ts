import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "vertex_staff_session";

function signToken(payload: string): string {
  const secret = process.env.STAFF_SESSION_SECRET || "dev-fallback-secret-change-in-env";
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyStaffPassword(password: string): boolean {
  const expected = process.env.STAFF_PASSWORD || "change-me-demo-staff-password";
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createStaffSessionValue(): string {
  const ts = Date.now().toString();
  const sig = signToken(ts);
  return `${ts}.${sig}`;
}

export function isStaffAuthenticated(): boolean {
  const raw = cookies().get(COOKIE_NAME)?.value;
  if (!raw) return false;
  const [ts, sig] = raw.split(".");
  if (!ts || !sig) return false;
  const expected = signToken(ts);
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export const STAFF_COOKIE_NAME = COOKIE_NAME;
