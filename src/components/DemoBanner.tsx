export function DemoBanner() {
  const isDemo = process.env.DEMO_MODE !== "false";
  if (!isDemo) return null;
  return (
    <div
      role="status"
      className="w-full bg-amber-900 text-amber-50 text-center text-sm font-semibold py-2 px-4 tracking-wide"
    >
      DEMO – example data only. Do not enter real information.
    </div>
  );
}
