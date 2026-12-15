import { NextResponse } from "next/server";
import { getSection } from "@/lib/sections";
import { updateFactFinderJson } from "@/lib/household";
import { writeAuditEvent } from "@/lib/audit";

// Mark a section "Not applicable" (or undo it) so it doesn't block progress.
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}));
  const section = getSection(String(body?.section || ""));
  if (!section || !section.allowNotApplicable) return NextResponse.json({ error: "Unknown section." }, { status: 400 });
  const value = Boolean(body?.notApplicable);
  const ok = await updateFactFinderJson(params.id, (j) => {
    const na = (j.notApplicable && typeof j.notApplicable === "object" ? j.notApplicable : {}) as Record<string, boolean>;
    if (value) na[section.key] = true;
    else delete na[section.key];
    return { ...j, notApplicable: na };
  });
  if (!ok) return NextResponse.json({ error: "Household not found." }, { status: 404 });
  await writeAuditEvent({ actor: "client", householdId: params.id, action: value ? "SECTION_MARKED_NA" : "SECTION_NA_CLEARED", step: section.key, details: {} });
  return NextResponse.json({ ok: true });
}
