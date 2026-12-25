"use client";

import React from "react";
import Link from "next/link";
import { WifiOff, RefreshCw, AlertTriangle, HeartPulse } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export default function OfflinePage() {
  const { language } = useApp();
  const isBn = language === "bn";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-main)] px-4 text-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--warning-amber)]/15 text-[var(--warning-amber)]">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          {isBn ? "আপনি এখন অফলাইনে আছেন" : "You are currently offline"}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {isBn
            ? "LifeLine AI অ্যাপ ক্যাশ থেকে চলছে। জরুরি অবস্থায় সরাসরি ৯৯৯ (বাংলাদেশ) নম্বরে কল করুন, অথবা পুনরায় সংযোগ দিয়ে আপনার রিপোর্ট ও সুস্থতার তথ্য সিঙ্ক করুন।"
            : "LifeLine AI is running from offline cache. For immediate life-threatening emergencies, call 999 directly, or reconnect to sync queued reports and wellness logs."}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--tech-blue)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            {isBn ? "পুনরায় চেষ্টা করুন" : "Retry Connection"}
          </button>
          <Link
            href="/report"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 px-4 py-2.5 text-sm font-semibold text-[var(--emergency-red)]"
          >
            <AlertTriangle className="h-4 w-4" />
            {isBn ? "রিপোর্ট পেজ খুলুন" : "Open Emergency Report"}
          </Link>
          <Link
            href="/wellness"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)]"
          >
            <HeartPulse className="h-4 w-4 text-[var(--success-green)]" />
            {isBn ? "ওয়েলনেস ও অফলাইন লগ" : "Open Wellness Offline Log"}
          </Link>
        </div>
      </div>
    </div>
  );
}
