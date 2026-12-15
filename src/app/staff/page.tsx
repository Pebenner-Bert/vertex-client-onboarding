import { buildStatements, isChecklistDoc } from "@/lib/accounts";
import { progressPercent } from "@/lib/constants";
import { ExampleTag } from "@/components/ExampleTag";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/staff-auth";

export const dynamic = "force-dynamic";

export default async function StaffDashboardPage() {
  if (!isStaffAuthenticated()) {
    redirect("/staff/login");
  }

  const households = await prisma.household.findMany({
    include: { stepProgress: true, documents: true, accounts: true },
    orderBy: { createdAt: "asc" }
  });

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-primary">Staff Onboarding Overview</h1>
        <Link href="/staff/audit" className="rounded-md border border-brand-primary px-4 py-2 text-sm font-semibold text-brand-primary">
          Audit Log &amp; CSV Export
        </Link>
      </div>

      <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Household</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3">Account Statements &amp; Tags</th>
              <th className="px-4 py-3">Missing Required Docs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {households.map((h) => {
              
              const pct = progressPercent(h.stepProgress);
              const missing = h.documents.filter((d) => isChecklistDoc(d) && d.required && d.status === "missing");
              const statements = buildStatements(h.accounts, h.documents);
              return (
                <tr key={h.id}>
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/onboarding/${h.id}/welcome`} className="text-brand-primary underline">
                      {h.displayName}<ExampleTag />
                    </Link>
                  </td>
                  <td className="px-4 py-3">{h.tier}</td>
                  <td className="px-4 py-3">{pct}%</td>
                  <td className="px-4 py-3 text-slate-700">
                    {statements.length === 0 ? (
                      <span className="text-slate-500">None yet</span>
                    ) : (
                      <ul className="space-y-1">
                        {statements.map((st) => (
                          <li key={st.accountId}>
                            <span className="font-medium">{st.fileName}</span>
                            {st.nickname ? ` (${st.nickname})` : ""}: {st.tags.join(", ")}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {statements.length === 0 ? "Account statement(s); " : ""}
                    {missing.length === 0 ? "None" : missing.map((m) => m.label).join(", ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
