"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Trash2, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import type { MoodLog, SleepLog, WellnessLog } from "@/types/wellness";

function getLast7Days(): { iso: string; day: string }[] {
  const base = new Date();
  const rows: { iso: string; day: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    rows.push({
      iso: dt.toISOString().slice(0, 10),
      day: dt.toLocaleDateString(undefined, { weekday: "short" }),
    });
  }
  return rows;
}

export default function WellnessInsightsPage() {
  const [logs, setLogs] = useState<WellnessLog[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [moodLogs, setMoodLogs] = useState<MoodLog[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/wellness/logs", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setLogs(d.logs ?? []);
      setSleepLogs(d.sleepLogs ?? []);
      setMoodLogs(d.moodLogs ?? []);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const weeklyTrend = useMemo(() => {
    return getLast7Days().map(({ iso, day }) => ({
      day,
      hydration: logs.filter(
        (l) => l.type === "HYDRATION" && l.logged_at.startsWith(iso)
      ).length,
      movement: logs.filter(
        (l) => l.type === "MOVEMENT" && l.logged_at.startsWith(iso)
      ).length,
      other: logs.filter(
        (l) =>
          l.type !== "HYDRATION" &&
          l.type !== "MOVEMENT" &&
          l.logged_at.startsWith(iso)
      ).length,
    }));
  }, [logs]);

  const sleepSeries = useMemo(() => {
    return [...sleepLogs]
      .reverse()
      .slice(-10)
      .map((s) => ({
        date: new Date(s.logged_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        hours: s.duration_hours,
      }));
  }, [sleepLogs]);

  const exportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      wellnessLogs: logs,
      sleepLogs,
      moodLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lifeline-ai-personal-wellness-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAllWellness = async () => {
    const res = await fetch("/api/wellness/logs?kind=ALL", {
      method: "DELETE",
    });
    if (res.ok) {
      setStatusMsg("All personal wellness logs & AI coach history deleted.");
      await load();
    }
  };

  return (
    <AppShell title="Progress & Personal Insights">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-teal-400" />
              <h2 className="text-base font-bold">
                Weekly Wellness Summaries (No Competitive Grades)
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Reflect gently on patterns across your recorded habits, sleep, and mood logs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--tech-blue)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--tech-blue)]" /> Export My Data
            </button>
            <button
              type="button"
              onClick={() => void deleteAllWellness()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--emergency-red)]/50 px-3.5 py-2 text-xs font-semibold text-[var(--emergency-red)] hover:bg-[var(--emergency-red)] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete All Logs
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-400">
            {statusMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <p className="text-xs text-[var(--text-secondary)]">Total Habit Entries</p>
            <p className="mt-1 font-mono text-2xl font-extrabold">{logs.length}</p>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <p className="text-xs text-[var(--text-secondary)]">Sleep Logs Recorded</p>
            <p className="mt-1 font-mono text-2xl font-extrabold">{sleepLogs.length}</p>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <p className="text-xs text-[var(--text-secondary)]">Private Mood Check-Ins</p>
            <p className="mt-1 font-mono text-2xl font-extrabold">{moodLogs.length}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
            <h3 className="mb-4 text-sm font-bold">
              7-Day Habit Logging Consistency
            </h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyTrend}>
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
                  <Bar dataKey="hydration" name="Hydration" fill="#3B82F6" />
                  <Bar dataKey="movement" name="Movement" fill="#22C55E" />
                  <Bar dataKey="other" name="Meals/Breaks/Custom" fill="#14B8A6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
            <h3 className="mb-4 text-sm font-bold">Sleep Duration Trend (Hours)</h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sleepSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <YAxis domain={[0, 12]} tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-color)",
                      color: "var(--text-primary)",
                    }}
                  />
                  <Line type="monotone" dataKey="hours" name="Hours" stroke="#818CF8" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
