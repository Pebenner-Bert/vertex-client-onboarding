import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/staff-auth";

export async function GET(req: Request) {
  if (!isStaffAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const householdId = searchParams.get("householdId") || undefined;
  const actor = searchParams.get("actor") || undefined;

  const events = await prisma.auditEvent.findMany({
    where: {
      ...(householdId ? { householdId } : {}),
      ...(actor ? { actor } : {})
    },
    orderBy: { timestampUtc: "desc" }
  });

  const rows = [
    ["id", "timestampUtc", "actor", "householdId", "action", "step", "prevHash", "eventHash", "retentionUntil", "detailsJson"].join(",")
  ];
  for (const e of events) {
    rows.push(
      [
        e.id,
        e.timestampUtc.toISOString(),
        e.actor,
        e.householdId ?? "",
        e.action,
        e.step ?? "",
        e.prevHash,
        e.eventHash,
        e.retentionUntil.toISOString(),
        `"${e.detailsJson.replace(/"/g, '""')}"`
      ].join(",")
    );
  }

  return new NextResponse(rows.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="vertex-audit-log.csv"'
    }
  });
}
