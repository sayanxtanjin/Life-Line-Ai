"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, LogIn } from "lucide-react";
import { loginSchema } from "@/lib/validation/schemas";
import { useApp } from "@/components/providers/AppProviders";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ShurokkhaLogo } from "@/components/ui/ShurokkhaLogo";
import { PublicHeader } from "@/components/layout/PublicChrome";

type LoginValues = z.infer<typeof loginSchema>;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const { refreshAuth, systemStatus, dict } = useApp();
  const [serverError, setServerError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  const demoAccounts = [
    { label: dict.auth.rolesDemo.citizen, email: "citizen@demo.shurokkha.local", pass: "DemoUser123!" },
    { label: dict.auth.rolesDemo.mainAdmin, email: "admin@demo.shurokkha.local", pass: "DemoAdmin123!" },
    { label: dict.auth.rolesDemo.fireAdmin, email: "fire.admin@demo.shurokkha.local", pass: "DemoStation123!" },
    { label: dict.auth.rolesDemo.healthStaff, email: "health.staff@demo.shurokkha.local", pass: "DemoStation123!" },
    { label: dict.auth.rolesDemo.disasterAdmin, email: "disaster.admin@demo.shurokkha.local", pass: "DemoStation123!" },
    { label: dict.auth.rolesDemo.responder, email: "responder@demo.shurokkha.local", pass: "DemoResponder123!" },
  ];

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const performLogin = async (values: LoginValues) => {
    setServerError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || "Invalid credentials");
      return;
    }
    await refreshAuth();
    router.push(nextPath || data.redirectTo || "/dashboard");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl sm:p-8">
          <div className="mb-6 flex justify-center">
            <ShurokkhaLogo variant="login" />
          </div>

          <h1 className="text-center text-xl font-bold">{dict.auth.signInTitle}</h1>
          <p className="mt-1 text-center text-xs text-[var(--text-secondary)]">
            {dict.auth.signInSubtitle}
          </p>

          {serverError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-3 text-xs text-[var(--emergency-red)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(performLogin)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1 block text-xs font-semibold">
                {dict.auth.emailLabel}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm focus:border-[var(--tech-blue)] focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-[var(--emergency-red)]">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="password" className="text-xs font-semibold">
                  {dict.auth.passwordLabel}
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[var(--tech-blue)] hover:underline"
                >
                  {dict.auth.forgotPassword}
                </Link>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register("password")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm focus:border-[var(--tech-blue)] focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-[var(--emergency-red)]">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--tech-blue)] py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{isSubmitting ? dict.auth.signingIn : dict.auth.signInBtn}</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const sb = getSupabaseBrowserClient();
                if (!sb || systemStatus.demoMode) {
                  setServerError(
                    "Google OAuth requires live Supabase Auth credentials & Google provider setup in .env.local. Use email login or Demo Quick Sign-In below."
                  );
                  return;
                }
                const { error } = await sb.auth.signInWithOAuth({
                  provider: "google",
                  options: {
                    redirectTo: `${window.location.origin}/dashboard`,
                  },
                });
                if (error) setServerError(error.message);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--tech-blue)]"
            >
              <span>Continue with Google (OAuth)</span>
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            {dict.auth.needAccount}{" "}
            <Link
              href="/register"
              className="font-semibold text-[var(--tech-blue)] hover:underline"
            >
              {dict.auth.registerHere}
            </Link>
          </p>

          {systemStatus.demoMode && (
            <div className="mt-6 border-t border-[var(--border-color)] pt-5">
              <p className="text-center text-[11px] font-bold uppercase tracking-wider text-[var(--warning-amber)]">
                {dict.auth.demoQuickTitle}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={async () => {
                      setDemoLoading(acc.email);
                      await performLogin({ email: acc.email, password: acc.pass });
                      setDemoLoading(null);
                    }}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-2 text-left text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--tech-blue)] disabled:opacity-50"
                  >
                    {demoLoading === acc.email ? dict.auth.signingIn : acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}
