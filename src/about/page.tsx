"use client";

import React from "react";
import { PublicFooter, PublicHeader } from "@/components/layout/PublicChrome";
import { useApp } from "@/components/providers/AppProviders";
import { ShieldCheck, GitFork, Brain } from "lucide-react";

export default function AboutPage() {
  const { dict } = useApp();
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-extrabold">{dict.about.title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          {dict.about.intro}
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
            <Brain className="h-6 w-6 text-[var(--tech-blue)]" />
            <h2 className="mt-3 text-base font-bold">{dict.about.card1Title}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.about.card1Desc}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
            <GitFork className="h-6 w-6 text-[var(--emergency-red)]" />
            <h2 className="mt-3 text-base font-bold">{dict.about.card2Title}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.about.card2Desc}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
            <ShieldCheck className="h-6 w-6 text-[var(--success-green)]" />
            <h2 className="mt-3 text-base font-bold">{dict.about.card3Title}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.about.card3Desc}
            </p>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
