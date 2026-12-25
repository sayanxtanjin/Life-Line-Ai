"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BellOff,
  Brain,
  Clock,
  Droplets,
  Eye,
  HeartHandshake,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Smile,
  Sparkles,
  WifiOff,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import {
  applyAccessibilityClasses,
  enqueueOfflineWellnessEntry,
  getOfflineWellnessQueue,
  syncOfflineWellnessQueue,
} from "@/lib/wellness/offline-queue";
import type {
  MoodLog,
  SleepLog,
  WellnessLog,
  WellnessPreferences,
  WellnessReminder,
} from "@/types/wellness";

function getLast7Days(): { iso: string; day: string }[] {
  const base = new Date();
  const days: { iso: string; day: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    days.push({
      iso: dt.toISOString().slice(0, 10),
      day: dt.toLocaleDateString(undefined, { weekday: "short" }),
    });
  }
  return days;
}

function getOneHourLaterIso(): string {
  const d = new Date();
  d.setHours(d.getHours() + 1);
  return d.toISOString();
}

export default function WellnessHomePage() {
  const { user, language } = useApp();
  const [logs, setLogs] = useState<WellnessLog[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [moodLogs, setMoodLogs] = useState<MoodLog[]>([]);
  const [reminders, setReminders] = useState<WellnessReminder[]>([]);
  const [prefs, setPrefs] = useState<WellnessPreferences | null>(null);
  const [offlineCount, setOfflineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setOfflineCount(getOfflineWellnessQueue().length);
    try {
      const res = await fetch("/api/wellness/logs", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setLogs(d.logs ?? []);
        setSleepLogs(d.sleepLogs ?? []);
        setMoodLogs(d.moodLogs ?? []);
        setReminders(d.reminders ?? []);
        setPrefs(d.preferences ?? null);
        if (d.preferences) {
          applyAccessibilityClasses(
            Boolean(d.preferences.accessibility_large_text),
            Boolean(d.preferences.accessibility_high_contrast)
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadAll();
    });
  }, [loadAll]);

  const firstName = (user?.full_name || "Friend").split(" ")[0];
  const todayPrefix = new Date().toISOString().slice(0, 10);

  const summary = useMemo(() => {
    const todayHydration = logs
      .filter((l) => l.type === "HYDRATION" && l.logged_at.startsWith(todayPrefix))
      .reduce((acc, l) => acc + l.value, 0);
    const todayMovement = logs
      .filter((l) => l.type === "MOVEMENT" && l.logged_at.startsWith(todayPrefix))
      .reduce((acc, l) => acc + l.value, 0);
    const latestSleep = sleepLogs[0] || null;
    const latestMood = moodLogs[0] || null;
    return { todayHydration, todayMovement, latestSleep, latestMood };
  }, [logs, sleepLogs, moodLogs, todayPrefix]);

  // Grounded single AI insight based strictly on user logs
  const groundedInsight = useMemo(() => {
    const total7 = logs.length + sleepLogs.length + moodLogs.length;
    if (total7 === 0) {
      return language === "bn"
        ? "এখনও কোনো লগ যোগ করা হয়নি। পানি পান, ঘুম বা মনের অবস্থা লগ করলে এখানে আপনার নিজের লগের ওপর ভিত্তি করে পর্যবেক্ষণ দেখা যাবে।"
        : "No wellness logs recorded yet. Add a water, sleep, movement, or mood entry to see a grounded reflection based on your own logs.";
    }
    const parts: string[] = [];
    if (summary.todayHydration > 0) {
      parts.push(`you logged ${summary.todayHydration} ml of water today`);
    } else {
      parts.push("no water logged yet today");
    }
    if (summary.latestSleep) {
      parts.push(
        `your most recent sleep log was ${summary.latestSleep.duration_hours} hrs`
      );
    } else {
      parts.push("sleep logs are currently empty");
    }
    return `Grounded in your recent entries: ${parts.join(", ")}. Small steady habits matter more than strict targets.`;
  }, [logs.length, sleepLogs.length, moodLogs.length, summary, language]);

  const weeklyBars = useMemo(() => {
    return getLast7Days().map(({ iso, day }) => ({
      day,
      entries:
        logs.filter((l) => l.logged_at.startsWith(iso)).length +
        sleepLogs.filter((s) => s.logged_at.startsWith(iso)).length +
        moodLogs.filter((m) => m.logged_at.startsWith(iso)).length,
    }));
  }, [logs, sleepLogs, moodLogs]);

  const quickLogWater = async () => {
    const payload = {
      kind: "wellness_log" as const,
      type: "HYDRATION" as const,
      label: "Quick Water Glass",
      value: 250,
      unit: "ml",
      note: "Logged from Wellness Home",
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const q = enqueueOfflineWellnessEntry(payload);
      setOfflineCount(q.length);
      setToast("Offline mode: saved 250ml water locally to sync later.");
      return;
    }
    try {
      const res = await fetch("/api/wellness/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setToast("Logged 250 ml water.");
        await loadAll();
      }
    } catch {
      const q = enqueueOfflineWellnessEntry(payload);
      setOfflineCount(q.length);
      setToast("Connection lost: saved locally for offline sync.");
    }
  };

  const toggleReminder = async (r: WellnessReminder) => {
    await fetch("/api/wellness/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: r.id, enabled: !r.enabled }),
    });
    await loadAll();
  };

  const snoozeReminder = async (r: WellnessReminder) => {
    const snoozeUntil = getOneHourLaterIso();
    await fetch("/api/wellness/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: r.id, snooze_until: snoozeUntil }),
    });
    setToast(`Snoozed "${r.title}" for 1 hour.`);
    await loadAll();
  };

  const toggleA11y = async (field: "accessibility_large_text" | "accessibility_high_contrast") => {
    if (!prefs) return;
    const nextLarge =
      field === "accessibility_large_text"
        ? !prefs.accessibility_large_text
        : prefs.accessibility_large_text;
    const nextContrast =
      field === "accessibility_high_contrast"
        ? !prefs.accessibility_high_contrast
        : prefs.accessibility_high_contrast;
    applyAccessibilityClasses(nextLarge, nextContrast);
    const res = await fetch("/api/wellness/logs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessibility_large_text: nextLarge,
        accessibility_high_contrast: nextContrast,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setPrefs(d.preferences);
    }
  };

  return (
    <AppShell title="LifeLine AI — Wellness Home">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>
            <h2 className="mt-1 text-xl font-bold">
              {language === "bn"
                ? `স্বাগতম, ${firstName} — আপনার আজকের সুস্থতা সঙ্গী`
                : `Welcome back, ${firstName}`}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {language === "bn"
                ? "কোনো চাপ বা স্কোর ছাড়াই ছোট ছোট সুস্থ অভ্যাস গড়ে তুলুন।"
                : "Make healthy daily routines easier at your own pace — no streak pressure or body scoring."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleA11y("accessibility_large_text")}
              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                prefs?.accessibility_large_text
                  ? "border-[var(--tech-blue)] bg-[var(--tech-blue)]/15 text-[var(--tech-blue)]"
                  : "border-[var(--border-color)] bg-[var(--bg-elevated)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> Larger Text
            </button>
            <button
              type="button"
              onClick={() => void toggleA11y("accessibility_high_contrast")}
              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                prefs?.accessibility_high_contrast
                  ? "border-[var(--tech-blue)] bg-[var(--tech-blue)]/15 text-[var(--tech-blue)]"
                  : "border-[var(--border-color)] bg-[var(--bg-elevated)]"
              }`}
            >
              High Contrast
            </button>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-400">
            {toast}
          </div>
        )}

        {offlineCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[var(--warning-amber)]">
              <WifiOff className="h-4 w-4" />
              <span>{offlineCount} offline habit entry(s) queued locally.</span>
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await syncOfflineWellnessQueue();
                setToast(`Synced ${res.synced} entry(s); ${res.remaining} remaining.`);
                await loadAll();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--warning-amber)] px-3 py-1.5 font-bold text-black"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync Now
            </button>
          </div>
        )}

        {/* Daily Overview Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Hydration Today</span>
              <Droplets className="h-4 w-4 text-[var(--tech-blue)]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
              {summary.todayHydration} ml
            </p>
            <button
              type="button"
              onClick={() => void quickLogWater()}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-400 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Log Water (+250ml)
            </button>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Last Sleep Log</span>
              <Moon className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
              {summary.latestSleep ? `${summary.latestSleep.duration_hours} hrs` : "—"}
            </p>
            <Link
              href="/wellness/health#sleep"
              className="mt-2 inline-block text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              Log or view sleep →
            </Link>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Movement Today</span>
              <Activity className="h-4 w-4 text-[var(--success-green)]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
              {summary.todayMovement} min
            </p>
            <Link
              href="/wellness/health#movement"
              className="mt-2 inline-block text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              Stretch or walk log →
            </Link>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Latest Mood Check-In</span>
              <Smile className="h-4 w-4 text-[var(--warning-amber)]" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold">
              {summary.latestMood ? summary.latestMood.mood_label : "—"}
            </p>
            <Link
              href="/wellness/health#mood"
              className="mt-2 inline-block text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              Private check-in & breathing →
            </Link>
          </div>
        </div>

        {/* Quick Actions Bar */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => void quickLogWater()}
            className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 text-left hover:border-teal-500"
          >
            <Droplets className="h-5 w-5 text-[var(--tech-blue)]" />
            <div>
              <p className="text-xs font-bold">Log Water</p>
              <p className="text-[11px] text-[var(--text-secondary)]">1-tap 250 ml entry</p>
            </div>
          </button>
          <Link
            href="/wellness/health#mood"
            className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 hover:border-teal-500"
          >
            <HeartHandshake className="h-5 w-5 text-teal-400" />
            <div>
              <p className="text-xs font-bold">Mood &amp; Breathing</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Private check-in &amp; 4-4-4 calm</p>
            </div>
          </Link>
          <Link
            href="/wellness/health#custom"
            className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 hover:border-teal-500"
          >
            <Plus className="h-5 w-5 text-[var(--success-green)]" />
            <div>
              <p className="text-xs font-bold">Add Custom Habit</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Reading, breaks, prep</p>
            </div>
          </Link>
          <Link
            href="/wellness/coach"
            className="flex items-center gap-3 rounded-xl border border-teal-500/40 bg-teal-500/10 p-4 hover:bg-teal-500/20"
          >
            <Sparkles className="h-5 w-5 text-teal-400" />
            <div>
              <p className="text-xs font-bold">Ask AI Wellness Coach</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Routine, meals, patterns</p>
            </div>
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Next Reminders with Snooze / Pause */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-teal-400" />
                <h3 className="text-base font-bold">Next Personal Reminders</h3>
              </div>
              <Link
                href="/wellness/reminders"
                className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
              >
                Manage All →
              </Link>
            </div>

            {loading ? (
              <p className="text-xs text-[var(--text-secondary)]">Loading reminders...</p>
            ) : reminders.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No reminders configured yet.</p>
            ) : (
              <div className="space-y-2.5">
                {reminders.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold">
                        {r.title}{" "}
                        <span className="font-mono text-[11px] text-teal-400">
                          {r.schedule_time}
                        </span>
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {r.category.replace(/_/g, " ")} •{" "}
                        {!r.enabled
                          ? "Paused"
                          : r.snooze_until
                            ? `Snoozed until ${new Date(r.snooze_until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                            : "Active"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void snoozeReminder(r)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold hover:border-[var(--tech-blue)]"
                      >
                        <BellOff className="h-3 w-3" /> Snooze 1h
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleReminder(r)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold hover:border-[var(--tech-blue)]"
                      >
                        {r.enabled ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        {r.enabled ? "Pause" : "Resume"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grounded AI Insight + Weekly Consistency */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-teal-500/35 bg-[var(--bg-card)] p-5 text-xs">
              <div className="flex items-center gap-2 font-bold text-teal-400">
                <Brain className="h-4 w-4" />
                <span>Grounded Personal Insight (Educational Only)</span>
              </div>
              <p className="mt-2 leading-relaxed text-[var(--text-primary)]">
                {groundedInsight}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  Weekly Consistency (Logged Actions — No Grades)
                </h3>
                <Link
                  href="/wellness/insights"
                  className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
                >
                  Full Insights →
                </Link>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyBars}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-card)",
                        borderColor: "var(--border-color)",
                        color: "var(--text-primary)",
                      }}
                    />
                    <Bar dataKey="entries" name="Entries" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
