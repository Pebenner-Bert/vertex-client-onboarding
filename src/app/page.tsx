import { computePercent } from "@/lib/progress";
import { ExampleTag } from "@/components/ExampleTag";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const households = await prisma.household.findMany({
    include: { stepProgress: true, documents: true, accounts: true, clients: true },
    orderBy: { createdAt: "asc" }
  });

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-primary">Vertex Client Intake (Demo)</h1>
        <p className="mt-2 text-slate-700">
          Select a seeded demo household below to walk through the 6-step client intake flow. Intake assumes the intro meeting has already happened.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {households.map((h) => {
          
          const pct = computePercent(h);
          return (
            <div key={h.id} className="bg-white rounded-lg border border-slate-200 p-5 flex flex-col justify-between gap-4">
              <div>
                <span className="inline-block text-xs font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-brand-primary">
                  {h.tier} Tier
                </span>
                <h2 className="mt-2 text-lg font-semibold text-slate-900">{h.displayName}<ExampleTag /></h2>
                <p className="text-sm text-slate-600 mt-1">Progress: {pct}% complete</p>
              </div>
              <Link
                href={`/onboarding/${h.id}/welcome`}
                className="inline-block text-center rounded-md bg-brand-primary text-white text-sm font-semibold px-4 py-2 hover:opacity-90"
              >
                Open Onboarding
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
