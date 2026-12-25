"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, UserPlus } from "lucide-react";
import { registerSchema } from "@/lib/validation/schemas";
import { useApp } from "@/components/providers/AppProviders";
import { ShurokkhaLogo } from "@/components/ui/ShurokkhaLogo";
import { PublicHeader } from "@/components/layout/PublicChrome";

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth, dict } = useApp();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || "Registration failed");
      return;
    }
    await refreshAuth();
    router.push(data.redirectTo || "/dashboard");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl sm:p-8">
          <div className="mb-5 flex justify-center">
            <ShurokkhaLogo variant="login" />
          </div>

          <h1 className="text-center text-xl font-bold">
            {dict.auth.createTitle}
          </h1>
          <p className="mt-1 text-center text-xs text-[var(--text-secondary)]">
            {dict.auth.createSubtitle}
          </p>

          {serverError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-3 text-xs text-[var(--emergency-red)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="full_name" className="mb-1 block text-xs font-semibold">
                {dict.auth.fullNameLabel}
              </label>
              <input
                id="full_name"
                {...register("full_name")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
              {errors.full_name && (
                <p className="mt-1 text-xs text-[var(--emergency-red)]">
                  {errors.full_name.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="reg_email" className="mb-1 block text-xs font-semibold">
                {dict.auth.emailLabel}
              </label>
              <input
                id="reg_email"
                type="email"
                {...register("email")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-[var(--emergency-red)]">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className="mb-1 block text-xs font-semibold">
                {dict.auth.phoneOptLabel}
              </label>
              <input
                id="phone"
                {...register("phone")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="reg_password" className="mb-1 block text-xs font-semibold">
                {dict.auth.passwordLabel}
              </label>
              <input
                id="reg_password"
                type="password"
                {...register("password")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-[var(--emergency-red)]">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="confirm_password" className="mb-1 block text-xs font-semibold">
                {dict.auth.confirmPasswordLabel}
              </label>
              <input
                id="confirm_password"
                type="password"
                {...register("confirm_password")}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-[var(--emergency-red)]">
                  {errors.confirm_password.message}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                {...register("accept_terms")}
                className="mt-0.5 rounded"
              />
              <span>
                {dict.auth.termsPrefix}{" "}
                <Link href="/terms" className="text-[var(--tech-blue)] underline">
                  {dict.nav.terms}
                </Link>{" "}
                {dict.auth.andText}{" "}
                <Link href="/privacy" className="text-[var(--tech-blue)] underline">
                  {dict.nav.privacy}
                </Link>
                .
              </span>
            </label>
            {errors.accept_terms && (
              <p className="text-xs text-[var(--emergency-red)]">
                {errors.accept_terms.message}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--tech-blue)] py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              <span>{isSubmitting ? dict.auth.creatingBtn : dict.auth.createBtn}</span>
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            {dict.auth.alreadyRegistered}{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--tech-blue)] hover:underline"
            >
              {dict.auth.signInLink}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
