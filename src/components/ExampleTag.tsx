// Visible "EXAMPLE" label for seeded demo values. Shown unless demo mode is explicitly off.
export function isDemoDisplay(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false" && process.env.DEMO_MODE !== "false";
}

export function ExampleTag() {
  if (!isDemoDisplay()) return null;
  return (
    <span
      data-example-tag
      className="ml-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-amber-900"
    >
      EXAMPLE
    </span>
  );
}
