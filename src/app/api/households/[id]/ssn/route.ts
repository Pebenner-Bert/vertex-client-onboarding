import { NextResponse } from "next/server";
import { saveClientSsn } from "@/lib/ssn";
import { sensitiveFieldsEnabled, SENSITIVE_DISABLED_ERROR } from "@/lib/sensitive";

// Save (or replace) the primary or spouse SSN. Responds with the masked last 4 only.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  // Demo: SSN collection is off. Reject before reading the value; nothing is written (not even an audit row).
  if (!sensitiveFieldsEnabled()) return NextResponse.json({ error: SENSITIVE_DISABLED_ERROR }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const role = body?.role === "SPOUSE" ? "SPOUSE" : body?.role === "PRIMARY" ? "PRIMARY" : null;
  if (!role) return NextResponse.json({ error: "role must be PRIMARY or SPOUSE." }, { status: 400 });
  const result = await saveClientSsn(params.id, role, body?.ssn);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, masked: result.masked });
}
