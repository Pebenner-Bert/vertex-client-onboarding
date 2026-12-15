import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/staff-auth";
import { verifyAuditHashChain } from "@/lib/audit";

export const dynamic = "force-dynamic";

export default async function StaffAuditPage({
  searchParams
}: {
  searchParams: { householdId?: string; actor?: string };
}) {
  if (!isStaffAuthenticated()) {
    redirect("/staff/login");
  }

  const chainStatus = await verifyAuditHashChain();
  const events = await prisma.auditEvent.findMany({
    where: {
      ...(searchParams.householdId ? { householdId: searchParams.householdId } : {}),
      ...(searchParams.actor ? { actor: searchParams.actor } : {})
    },
    orderBy: { timestampUtc: "desc" },
    take: 200
  });

  const exportUrl = `/api/staff/audit/export?householdId=${encodeURIComponent(
    searchParams.householdId || ""
  )}&actor=${encodeURIComponent(searchParams.actor || "")}`;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-primary">Audit Trail (Hash-Chained, Demo)</h1>
          <p className="text-xs text-slate-600 mt-1">
            Hash Chain Integrity:{" "}
            <strong className={chainStatus.valid ? "text-emerald-700" : "text-red-700"}>
              {chainStatus.valid ? `VERIFIED (${chainStatus.checked} events)` : `BROKEN at ${chainStatus.brokenAtId}`}
            </strong>
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/staff" className="rounded-md border border-slate-300 px-3 py-2 text-sm">Back to Staff</Link>
          <a href={exportUrl} className="rounded-md bg-brand-primary text-white px-4 py-2 text-sm font-semibold">
            Export CSV
          </a>
        </div>
      </div>

      <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b text-slate-600 uppercase">
            <tr>
              <th className="px-3 py-2">Timestamp (UTC)</th>
              <th className="px-3 py-2">Actor</th>
              <th className="px-3 py-2">Household</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">Step</th>
              <th className="px-3 py-2">Event Hash (prefix)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {events.map((e) => (
              <tr key={e.id}>
                <td className="px-3 py-2 whitespace-nowrap">{e.timestampUtc.toISOString()}</td>
                <td className="px-3 py-2">{e.actor}</td>
                <td className="px-3 py-2">{e.householdId || "—"}</td>
                <td className="px-3 py-2 font-medium">{e.action}</td>
                <td className="px-3 py-2">{e.step || "—"}</td>
                <td className="px-3 py-2 font-mono">{e.eventHash.slice(0, 16)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
