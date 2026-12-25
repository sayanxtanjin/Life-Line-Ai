"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PublicHeader } from "@/components/layout/PublicChrome";
import { useApp } from "@/components/providers/AppProviders";

function ResetContent() {
  const { dict } = useApp();
  const sp = useSearchParams();
  const [token, setToken] = useState(sp.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<{ ok?: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        password,
        confirm_password: confirmPassword,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus({ ok: true, text: data.message });
    } else {
      setStatus({ ok: false, text: data.error || "Unable to reset password" });
    }
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl">
          <h1 className="text-xl font-bold">{dict.auth.resetTitle}</h1>
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold">{dict.auth.resetToken}</label>
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{dict.auth.newPassword}</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{dict.auth.confirmPasswordLabel}</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[var(--tech-blue)] py-2.5 text-sm font-semibold text-white"
            >
              {loading ? dict.auth.resetting : dict.auth.resetBtn}
            </button>
          </form>
          {status && (
            <div
              className={`mt-4 rounded-lg border p-3 text-xs ${
                status.ok
                  ? "border-[var(--success-green)]/40 bg-[var(--success-green)]/10 text-[var(--success-green)]"
                  : "border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 text-[var(--emergency-red)]"
              }`}
            >
              <p>{status.text}</p>
              {status.ok && (
                <Link href="/login" className="mt-2 inline-block font-bold underline">
                  {dict.auth.returnLogin}
                </Link>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <ResetContent />
    </Suspense>
  );
}
