"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const TOPICS = [
  { key: "goals", title: "Primary Financial Goals", label: "What are your top financial goals over the next 5–10 years?" },
  { key: "timeHorizon", title: "Time Horizon", label: "What is your primary investment time horizon (e.g., 5–10 years, 15+ years)?" },
  { key: "riskComfort", title: "Risk Comfort", label: "How would you describe your comfort with market fluctuations (Conservative, Moderate, Growth)?" },
  { key: "upcomingEvents", title: "Major Upcoming Events", label: "Any upcoming business sale, retirement, inheritance, or major liquidity event?" },
  { key: "contactPreference", title: "Preferred Contact Method", label: "How do you prefer to be contacted (Phone, Email, Video) and best times?" }
];

export function QuestionnaireClient({
  householdId,
  initialAnswers
}: {
  householdId: string;
  initialAnswers: Record<string, string>;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers);
  const [index, setIndex] = useState<number>(Number(initialAnswers._currentIndex || 0));
  const [error, setError] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const topic = TOPICS[index] || TOPICS[0];

  async function save(nextAnswers: Record<string, string>, complete = false) {
    setSaving(true);
    try {
      await fetch(`/api/households/${householdId}/questionnaire`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: nextAnswers, complete })
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleNext() {
    if (!answers[topic.key]?.trim()) {
      setError("Please enter a response before continuing.");
      return;
    }
    setError("");
    if (index < TOPICS.length - 1) {
      const nextIdx = index + 1;
      const updated = { ...answers, _currentIndex: String(nextIdx) };
      setAnswers(updated);
      setIndex(nextIdx);
      await save(updated, false);
    } else {
      await save(answers, true);
      router.push(`/onboarding/${householdId}/fact-finder`);
      router.refresh();
    }
  }

  async function handleSaveLater() {
    const updated = { ...answers, _currentIndex: String(index) };
    await save(updated, false);
    router.push(`/onboarding/${householdId}/welcome`);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>Topic {index + 1} of {TOPICS.length}</span>
        <span>{saving ? "Saving..." : "Autosaved"}</span>
      </div>
      <h1 className="text-xl font-bold text-brand-primary">{topic.title}</h1>
      <div>
        <label htmlFor="q-input" className="block text-sm font-medium text-slate-800 mb-2">
          {topic.label}
        </label>
        <textarea
          id="q-input"
          rows={4}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
          value={answers[topic.key] || ""}
          onChange={(e) => {
            const updated = { ...answers, [topic.key]: e.target.value };
            setAnswers(updated);
          }}
          onBlur={() => save({ ...answers, _currentIndex: String(index) }, false)}
        />
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex(Math.max(0, index - 1))}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleSaveLater}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
          >
            Save and finish later
          </button>
        </div>
        <button
          type="button"
          onClick={handleNext}
          className="rounded-md bg-brand-primary text-white px-5 py-2 text-sm font-semibold hover:opacity-90"
        >
          {index === TOPICS.length - 1 ? "Complete & Continue" : "Next"}
        </button>
      </div>
    </div>
  );
}
