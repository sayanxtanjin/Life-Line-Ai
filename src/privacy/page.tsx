"use client";

import React from "react";
import { PublicFooter, PublicHeader } from "@/components/layout/PublicChrome";
import { useApp } from "@/components/providers/AppProviders";

export default function PrivacyPage() {
  const { dict } = useApp();
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-extrabold">{dict.privacy.title}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{dict.privacy.p1}</p>
        <h2 className="pt-2 text-lg font-bold">{dict.privacy.h2}</h2>
        <p className="text-sm text-[var(--text-secondary)]">{dict.privacy.p2}</p>
      </main>
      <PublicFooter />
    </div>
  );
}
