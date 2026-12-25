"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Calendar,
  Check,
  Droplets,
  Eye,
  Moon,
  Pill,
  Plus,
  Smile,
  Trash2,
  Utensils,
  Wind,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { enqueueOfflineWellnessEntry } from "@/lib/wellness/offline-queue";
import type * as W from "@/types/wellness";

const RELAXATION_PROMPTS = [
  "What small thing brought you a moment of calm today?",
  "Name one gentle thing you can let go of before resting tonight.",
  "Notice your shoulders and jaw — take one slow exhale and relax them.",
];

export default function MyHealthHubPage() {
  const [logs, setLogs] = useState<W.WellnessLog[]>([]);
  const [sleepLogs, setSleepLogs] = useState<W.SleepLog[]>([]);
  const [moodLogs, setMoodLogs] = useState<W.MoodLog[]>([]);
  const [appointments, setAppointments] = useState<W.HealthAppointment[]>([]);
  const [medications, setMedications] = useState<W.MedicationSchedule[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Hydration & Habit quick inputs
  const [waterMl, setWaterMl] = useState(250);
  const [moveLabel, setMoveLabel] = useState("Light 15-minute walk");
  const [moveMinutes, setMoveMinutes] = useState(15);
  const [mealLabel, setMealLabel] = useState("Balanced homemade meal");
  const [mealNote, setMealNote] = useState("");
  const [customTitle, setCustomTitle] = useState("");

  // Sleep inputs
  const [sleepTime, setSleepTime] = useState("23:00");
  const [wakeTime, setWakeTime] = useState("06:45");
  const [sleepHours, setSleepHours] = useState(7.75);
  const [sleepNote, setSleepNote] = useState("");

  // Mood & Breathing Exercise state
  const [moodLabel, setMoodLabel] = useState<W.MoodLog["mood_label"]>("CALM");
  const [moodJournal, setMoodJournal] = useState("");
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathTick, setBreathTick] = useState(0);

  // Medication inputs (user-entered instructions only)
  const [medName, setMedName] = useState("");
  const [medInstr, setMedInstr] = useState("");
  const [medTime, setMedTime] = useState("09:00");

  // Organizer inputs
  const [orgKind, setOrgKind] =
    useState<W.HealthAppointment["kind"]>("APPOINTMENT");
  const [orgTitle, setOrgTitle] = useState("");
  const [orgDate, setOrgDate] = useState("");
  const [orgDoc, setOrgDoc] = useState("");
  const [orgNotes, setOrgNotes] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/wellness/logs", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setLogs(d.logs ?? []);
      setSleepLogs(d.sleepLogs ?? []);
      setMoodLogs(d.moodLogs ?? []);
      setAppointments(d.appointments ?? []);
      setMedications(d.medications ?? []);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  useEffect(() => {
    if (!breathRunning) return;
    const t = setInterval(() => setBreathTick((c) => (c + 1) % 16), 1000);
    return () => clearInterval(t);
  }, [breathRunning]);

  const breathPhase =
    breathTick < 4
      ? "Inhale slowly (4s)"
      : breathTick < 8
        ? "Hold gently (4s)"
        : breathTick < 12
          ? "Exhale softly (4s)"
          : "Rest (4s)";

  const postHabit = async (
    type: W.WellnessLogType,
    label: string,
    value: number,
    unit: string,
    note?: string
  ) => {
    const body = { kind: "wellness_log" as const, type, label, value, unit, note: note || null };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineWellnessEntry(body);
      setStatusMsg(`Offline: "${label}" queued locally to sync when back online.`);
      return;
    }
    try {
      const res = await fetch("/api/wellness/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setStatusMsg(`Saved: ${label}`);
        await load();
      }
    } catch {
      enqueueOfflineWellnessEntry(body);
      setStatusMsg(`Saved "${label}" to offline queue.`);
    }
  };

  const deleteItem = async (kind: string, id: string) => {
    const res = await fetch(
      `/api/wellness/logs?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setStatusMsg("Entry deleted.");
      await load();
    }
  };

  return (
    <AppShell title="My Health & Daily Wellness">
      <div className="space-y-6">
        {statusMsg && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-400">
            {statusMsg}
          </div>
        )}

        {/* 1. Hydration, Movement, Eye/Posture & Custom Habits */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Hydration */}
          <div
            id="hydration"
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-[var(--tech-blue)]" />
              <h2 className="text-base font-bold">Hydration Tracker</h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Log water at your own comfort level (no rigid single fixed target).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={50}
                max={2000}
                value={waterMl}
                onChange={(e) => setWaterMl(Number(e.target.value))}
                className="w-24 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-mono"
              />
              <span className="text-xs text-[var(--text-secondary)]">ml</span>
              <button
                type="button"
                onClick={() => void postHabit("HYDRATION", "Water intake", waterMl, "ml")}
                className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                + Log Water
              </button>
              <button
                type="button"
                onClick={() => void postHabit("HYDRATION", "Full bottle", 500, "ml")}
                className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-semibold"
              >
                +500 ml
              </button>
            </div>
            <div className="max-h-36 space-y-1.5 overflow-y-auto pt-2 text-xs">
              {logs
                .filter((l) => l.type === "HYDRATION")
                .slice(0, 5)
                .map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-1.5"
                  >
                    <span>
                      {l.label}: <strong className="font-mono">{l.value} {l.unit}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteItem("wellness_log", l.id)}
                      aria-label="Delete hydration entry"
                      className="text-[var(--text-muted)] hover:text-[var(--emergency-red)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </div>

          {/* Movement, Eye & Posture, Meal, Custom Habits */}
          <div
            id="movement"
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--success-green)]" />
              <h2 className="text-base font-bold">
                Movement, Eye/Posture Breaks &amp; Custom Habits
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={moveLabel}
                onChange={(e) => setMoveLabel(e.target.value)}
                className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="Light 15-minute walk">Light 15-min walk</option>
                <option value="Seated gentle stretches">Seated gentle stretches</option>
                <option value="Stand & mobility break">Stand &amp; mobility break</option>
                <option value="Outdoor gentle stroll">Outdoor gentle stroll</option>
              </select>
              <input
                type="number"
                min={1}
                max={240}
                value={moveMinutes}
                onChange={(e) => setMoveMinutes(Number(e.target.value))}
                className="w-20 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => void postHabit("MOVEMENT", moveLabel, moveMinutes, "min")}
                className="rounded-lg bg-[var(--success-green)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Log Activity
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-color)] pt-3">
              <Eye className="h-4 w-4 text-[var(--tech-blue)]" />
              <button
                type="button"
                onClick={() =>
                  void postHabit(
                    "EYE_POSTURE",
                    "20-20-20 Eye Rest & Posture Reset",
                    1,
                    "break"
                  )
                }
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--tech-blue)]"
              >
                Log Eye &amp; Posture Break
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-color)] pt-3">
              <Utensils className="h-4 w-4 text-[var(--warning-amber)]" />
              <input
                value={mealLabel}
                onChange={(e) => setMealLabel(e.target.value)}
                placeholder="Balanced meal (no calorie tracking)"
                className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              />
              <input
                value={mealNote}
                onChange={(e) => setMealNote(e.target.value)}
                placeholder="Optional note"
                className="w-32 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void postHabit("MEAL", mealLabel, 1, "meal", mealNote)}
                className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-semibold"
              >
                Log Meal
              </button>
            </div>

            <div id="custom" className="flex flex-wrap items-center gap-2 border-t border-[var(--border-color)] pt-3">
              <input
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Custom habit (e.g. Reading 15m, Bedtime prep)"
                className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!customTitle.trim()) return;
                  await postHabit("CUSTOM", customTitle.trim(), 1, "entry");
                  setCustomTitle("");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--tech-blue)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Log Custom
              </button>
            </div>
          </div>
        </div>

        {/* 2. Sleep Assistant & Mood + Interactive Breathing */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Sleep Assistant */}
          <div
            id="sleep"
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-indigo-400" />
              <h2 className="text-base font-bold">Sleep Assistant &amp; Journal</h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Record sleep/wake patterns calmly. Never diagnoses sleep disorders.
            </p>
            <div className="grid gap-2 sm:grid-cols-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Sleep Time</label>
                <input
                  type="time"
                  value={sleepTime}
                  onChange={(e) => setSleepTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Wake Time</label>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Duration (hrs)</label>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={24}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>
            <input
              value={sleepNote}
              onChange={(e) => setSleepNote(e.target.value)}
              placeholder="Optional sleep journal note (e.g. dimmed screens 30 min early)..."
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await fetch("/api/wellness/logs", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "sleep_log",
                    sleep_time: sleepTime,
                    wake_time: wakeTime,
                    duration_hours: sleepHours,
                    quality_note: sleepNote || null,
                  }),
                });
                if (res.ok) {
                  setSleepNote("");
                  setStatusMsg("Sleep entry saved.");
                  await load();
                }
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Save Sleep Log
            </button>

            <div className="max-h-36 space-y-1.5 overflow-y-auto pt-2 text-xs">
              {sleepLogs.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2"
                >
                  <div>
                    <span className="font-mono font-bold">
                      {s.sleep_time} → {s.wake_time} ({s.duration_hours}h)
                    </span>
                    {s.quality_note && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {s.quality_note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteItem("sleep_log", s.id)}
                    aria-label="Delete sleep log"
                    className="text-[var(--text-muted)] hover:text-[var(--emergency-red)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Mood & Mental Wellness + Guided Breathing */}
          <div
            id="mood"
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smile className="h-4 w-4 text-[var(--warning-amber)]" />
                <h2 className="text-base font-bold">Mood &amp; Mental Wellness</h2>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                Private • Easy Delete
              </span>
            </div>

            {/* Interactive 4-4-4 Breathing Exercise */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-teal-500/35 bg-teal-500/10 p-3.5 text-xs">
              <div className="flex items-center gap-2.5">
                <Wind className="h-5 w-5 text-teal-400" />
                <div>
                  <p className="font-bold">4-4-4 Calm Breathing Exercise</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {breathRunning ? breathPhase : "Click Start for a gentle 16s breathing cycle"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBreathTick(0);
                  setBreathRunning((b) => !b);
                }}
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                {breathRunning ? "Pause" : "Start"}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["CALM", "GOOD", "OKAY", "TIRED", "STRESSED", "LOW"] as const).map(
                (m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMoodLabel(m)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      moodLabel === m
                        ? "bg-[var(--tech-blue)] text-white"
                        : "border border-[var(--border-color)] bg-[var(--bg-elevated)]"
                    }`}
                  >
                    {m}
                  </button>
                )
              )}
            </div>

            <textarea
              rows={2}
              value={moodJournal}
              onChange={(e) => setMoodJournal(e.target.value)}
              placeholder={RELAXATION_PROMPTS[0]}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await fetch("/api/wellness/logs", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "mood_log",
                    mood_label: moodLabel,
                    journal_text: moodJournal || null,
                    reflection_prompt: RELAXATION_PROMPTS[0],
                  }),
                });
                if (res.ok) {
                  setMoodJournal("");
                  setStatusMsg("Private mood check-in saved.");
                  await load();
                }
              }}
              className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Private Check-In
            </button>

            <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
              {moodLogs.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2"
                >
                  <div>
                    <span className="font-bold">{m.mood_label}</span>{" "}
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {new Date(m.logged_at).toLocaleDateString()}
                    </span>
                    {m.journal_text && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {m.journal_text}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteItem("mood_log", m.id)}
                    aria-label="Delete sensitive mood entry"
                    className="inline-flex items-center gap-1 rounded border border-[var(--emergency-red)]/40 px-2 py-0.5 text-[10px] font-semibold text-[var(--emergency-red)] hover:bg-[var(--emergency-red)] hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Medication Schedules & Personal Health Organizer */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Medication Schedules */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-[var(--emergency-red)]" />
              <h2 className="text-base font-bold">
                Medication Schedule (User-Entered Only)
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Enter schedules exactly as instructed by your clinician or pharmacy. LifeLine AI never recommends changing a dose.
            </p>
            <div className="grid gap-2 sm:grid-cols-3 text-xs">
              <input
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                placeholder="Medication name"
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              />
              <input
                value={medInstr}
                onChange={(e) => setMedInstr(e.target.value)}
                placeholder="Clinician instructions"
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              />
              <div className="flex gap-2">
                <input
                  type="time"
                  value={medTime}
                  onChange={(e) => setMedTime(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!medName.trim() || !medInstr.trim()) return;
                    await fetch("/api/wellness/logs", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        kind: "medication",
                        medication_name: medName.trim(),
                        instructions: medInstr.trim(),
                        reminder_times: [medTime],
                      }),
                    });
                    setMedName("");
                    setMedInstr("");
                    await load();
                  }}
                  className="rounded-lg bg-[var(--tech-blue)] px-3 py-1.5 font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 text-xs">
              {medications.map((med) => (
                <div
                  key={med.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3"
                >
                  <div>
                    <p className="font-bold">
                      {med.medication_name}{" "}
                      <span className="font-mono text-[11px] text-[var(--tech-blue)]">
                        {med.reminder_times.join(", ")}
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {med.instructions}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/wellness/logs", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            kind: "medication_dose",
                            medication_id: med.id,
                            status: "TAKEN",
                          }),
                        });
                        setStatusMsg(`Logged "${med.medication_name}" as Taken.`);
                        await load();
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[var(--success-green)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--success-green)]"
                    >
                      <Check className="h-3 w-3" /> Taken
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/wellness/logs", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            kind: "medication_dose",
                            medication_id: med.id,
                            status: "MISSED",
                          }),
                        });
                        setStatusMsg(`Logged "${med.medication_name}" as Missed.`);
                        await load();
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[var(--warning-amber)]/15 px-2.5 py-1 text-[11px] font-bold text-[var(--warning-amber)]"
                    >
                      <X className="h-3 w-3" /> Missed
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Personal Health Organizer */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-teal-400" />
              <h2 className="text-base font-bold">
                Personal Health Organizer (Appointments, Vaccines &amp; Notes)
              </h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <select
                value={orgKind}
                onChange={(e) =>
                  setOrgKind(e.target.value as W.HealthAppointment["kind"])
                }
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              >
                <option value="APPOINTMENT">Appointment</option>
                <option value="VACCINATION">Vaccination Reminder</option>
                <option value="NOTE">Personal Health Note</option>
                <option value="DOCUMENT">Document Reference</option>
              </select>
              <input
                type="datetime-local"
                value={orgDate}
                onChange={(e) => setOrgDate(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              />
              <input
                value={orgTitle}
                onChange={(e) => setOrgTitle(e.target.value)}
                placeholder="Title (e.g. Dental checkup)"
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              />
              <input
                value={orgDoc}
                onChange={(e) => setOrgDoc(e.target.value)}
                placeholder="Optional file/document label"
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
              />
            </div>
            <input
              value={orgNotes}
              onChange={(e) => setOrgNotes(e.target.value)}
              placeholder="Optional notes or questions to ask..."
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!orgTitle.trim()) return;
                await fetch("/api/wellness/logs", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    kind: "appointment",
                    entry_kind: orgKind,
                    title: orgTitle.trim(),
                    scheduled_at: orgDate ? new Date(orgDate).toISOString() : null,
                    document_name: orgDoc.trim() || null,
                    notes: orgNotes.trim() || null,
                  }),
                });
                setOrgTitle("");
                setOrgNotes("");
                setOrgDoc("");
                await load();
              }}
              className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Organizer Entry
            </button>

            <div className="max-h-36 space-y-1.5 overflow-y-auto pt-2 text-xs">
              {appointments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2"
                >
                  <div>
                    <span className="rounded bg-[var(--tech-blue)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[var(--tech-blue)]">
                      {a.kind}
                    </span>{" "}
                    <span className="font-bold">{a.title}</span>
                    {a.scheduled_at && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {new Date(a.scheduled_at).toLocaleString()}
                      </p>
                    )}
                    {a.notes && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {a.notes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteItem("appointment", a.id)}
                    aria-label="Delete organizer entry"
                    className="text-[var(--text-muted)] hover:text-[var(--emergency-red)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
