"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StaffLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/staff/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    if (!res.ok) {
      setError("Invalid staff password.");
      return;
    }
    router.push("/staff");
    router.refresh();
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h1 className="text-xl font-bold text-brand-primary">Staff Sign In</h1>
        <input
          type="password"
          required
          placeholder="Staff Password (STAFF_PASSWORD)"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="text-xs text-red-700">{error}</p>}
        <button type="submit" className="w-full rounded-md bg-brand-primary text-white py-2 text-sm font-semibold">
          Sign In
        </button>
      </form>
    </div>
  );
}
