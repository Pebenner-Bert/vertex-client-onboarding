import { ExampleTag } from "./ExampleTag";

// Disabled stand-in for a sensitive field while sensitive collection is off. It never accepts input.
export function SensitivePlaceholder({ label, masked, testId }: { label: string; masked: string; testId?: string }) {
  return (
    <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-3 space-y-1" data-sensitive-placeholder data-testid={testId}>
      <div className="text-xs font-medium text-slate-700">{label}</div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          disabled
          readOnly
          aria-label={label + " (demo placeholder)"}
          value={masked}
          className="w-44 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-sm text-slate-500"
        />
        <ExampleTag />
      </div>
      <p className="text-xs text-slate-500">Collected securely at launch — demo placeholder</p>
    </div>
  );
}
