"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicChrome";
import { useApp } from "@/components/providers/AppProviders";

export default function ForgotPasswordPage() {
  const { dict } = useApp();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [demoToken, setDemoToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setMessage(data.message || data.error);
    if (data.demoResetToken) setDemoToken(data.demoResetToken);
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl">
          <h1 className="text-xl font-bold">{dict.auth.recoveryTitle}</h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {dict.auth.recoverySubtitle}
          </p>
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[var(--tech-blue)] py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {loading ? dict.auth.requesting : dict.auth.requestReset}
            </button>
          </form>
          {message && (
            <div className="mt-4 rounded-lg border border-[var(--tech-blue)]/30 bg-[var(--tech-blue)]/10 p-3 text-xs">
              <p>{message}</p>
              {demoToken && (
                <Link
                  href={`/reset-password?token=${encodeURIComponent(demoToken)}`}
                  className="mt-2 inline-block font-bold text-[var(--tech-blue)] underline"
                >
                  Continue to Demo Password Reset
                </Link>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
