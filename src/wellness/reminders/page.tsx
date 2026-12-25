"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Clock,
  Pause,
  PhoneCall,
  Play,
  Plus,
  Share2,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import type {
  ReminderCategory,
  WellnessPreferences,
  WellnessReminder,
} from "@/types/wellness";

const CATEGORIES: ReminderCategory[] = [
  "HYDRATION",
  "SLEEP",
  "MOVEMENT",
  "MEAL",
  "MEDICATION",
  "EYE_POSTURE",
  "APPOINTMENT",
  "CUSTOM",
];

export default function WellnessRemindersPage() {
  const [reminders, setReminders] = useState<WellnessReminder[]>([]);
  const [prefs, setPrefs] = useState<WellnessPreferences | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ReminderCategory>("HYDRATION");
  const [time, setTime] = useState("10:00");
  const [freq, setFreq] = useState<"DAILY" | "WEEKDAYS" | "CUSTOM">("DAILY");
  const [familyShared, setFamilyShared] = useState(false);

  const [ecName, setEcName] = useState("");
  const [ecRel, setEcRel] = useState("");
  const [ecPhone, setEcPhone] = useState("");
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [rRes, lRes] = await Promise.all([
      fetch("/api/wellness/reminders", { cache: "no-store" }),
      fetch("/api/wellness/logs", { cache: "no-store" }),
    ]);
    if (rRes.ok) {
      const d = await rRes.json();
      setReminders(d.reminders ?? []);
    }
    if (lRes.ok) {
      const d = await lRes.json();
      setPrefs(d.preferences ?? null);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
      if (typeof window !== "undefined" && "Notification" in window) {
        setNotifPerm(Notification.permission);
      }
    });
  }, [load]);

  const requestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setStatusMsg("Browser Web Notifications are not supported in this browser.");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === "granted") {
      new Notification("LifeLine AI Wellness Reminders", {
        body: "Reminder notifications enabled. You control, pause, or snooze anytime.",
      });
    }
  };

  const createReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await fetch("/api/wellness/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        title: title.trim(),
        schedule_time: time,
        frequency: freq,
        family_shared: Boolean(prefs?.family_sharing_enabled && familyShared),
      }),
    });
    if (res.ok) {
      setTitle("");
      setStatusMsg("Reminder created.");
      await load();
    }
  };

  const patchReminder = async (patch: { id: string } & Partial<WellnessReminder>) => {
    await fetch("/api/wellness/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await load();
  };

  const savePrefs = async (patch: Partial<WellnessPreferences>) => {
    const res = await fetch("/api/wellness/logs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const d = await res.json();
      setPrefs(d.preferences);
      setStatusMsg("Preferences updated.");
    }
  };

  return (
    <AppShell title="Personal Reminders & Trusted Contacts">
      <div className="space-y-6">
        {statusMsg && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-400">
            {statusMsg}
          </div>
        )}

        {/* Create Reminder */}
        <form
          onSubmit={createReminder}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-teal-400" />
              <h2 className="text-base font-bold">Create Personal Reminder</h2>
            </div>
            <button
              type="button"
              onClick={() => void requestNotifications()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--tech-blue)]"
            >
              <Bell className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
              <span>
                Web Notifications: {notifPerm === "granted" ? "Enabled" : "Enable (Permission Req)"}
              </span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Reminder title (e.g. Evening stretch)"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ReminderCategory)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2"
            />
            <select
              value={freq}
              onChange={(e) =>
                setFreq(e.target.value as "DAILY" | "WEEKDAYS" | "CUSTOM")
              }
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKDAYS">Weekdays</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {prefs?.family_sharing_enabled ? (
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={familyShared}
                  onChange={(e) => setFamilyShared(e.target.checked)}
                />
                <span>Share this reminder with trusted contact (explicit opt-in)</span>
              </label>
            ) : (
              <span className="text-[11px] text-[var(--text-secondary)]">
                Family sharing is OFF by default. Enable below if desired.
              </span>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Create Reminder
            </button>
          </div>
        </form>

        {/* Active / Paused / Snoozed Reminders List */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
          <h3 className="text-base font-bold">
            Your Reminders ({reminders.length})
          </h3>
          {reminders.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3.5 text-xs"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{r.title}</span>
                  <span className="font-mono text-[11px] text-teal-400">
                    {r.schedule_time}
                  </span>
                  <span className="rounded bg-[var(--bg-card)] px-2 py-0.5 text-[10px]">
                    {r.category.replace(/_/g, " ")}
                  </span>
                  {r.family_shared && (
                    <span className="rounded bg-[var(--tech-blue)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--tech-blue)]">
                      Shared
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {r.frequency} •{" "}
                  {!r.enabled
                    ? "Paused"
                    : r.snooze_until
                      ? `Snoozed until ${new Date(r.snooze_until).toLocaleString()}`
                      : "Active"}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void patchReminder({
                      id: r.id,
                      snooze_until: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] px-2.5 py-1 text-[11px]"
                >
                  <BellOff className="h-3 w-3" /> 15m
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void patchReminder({
                      id: r.id,
                      snooze_until: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] px-2.5 py-1 text-[11px]"
                >
                  1h
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void patchReminder({ id: r.id, enabled: !r.enabled })
                  }
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] px-2.5 py-1 text-[11px] font-semibold"
                >
                  {r.enabled ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {r.enabled ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/wellness/reminders?id=${r.id}`, {
                      method: "DELETE",
                    });
                    await load();
                  }}
                  aria-label="Delete reminder"
                  className="rounded border border-[var(--emergency-red)]/40 px-2 py-1 text-[var(--emergency-red)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Busy/Quiet Hours, Opt-In Family Sharing & Emergency Contacts */}
        {prefs && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-[var(--tech-blue)]" />
                <h3 className="text-base font-bold">
                  Busy/Quiet Hours &amp; Opt-In Family Sharing
                </h3>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Busy Hours</label>
                  <input
                    value={prefs.busy_hours || ""}
                    onChange={(e) =>
                      setPrefs({ ...prefs, busy_hours: e.target.value })
                    }
                    placeholder="09:00-13:00"
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Quiet Hours</label>
                  <input
                    value={prefs.quiet_hours || ""}
                    onChange={(e) =>
                      setPrefs({ ...prefs, quiet_hours: e.target.value })
                    }
                    placeholder="23:00-06:30"
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 font-semibold pt-1">
                <input
                  type="checkbox"
                  checked={prefs.family_sharing_enabled}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      family_sharing_enabled: e.target.checked,
                    })
                  }
                />
                <span>
                  Opt in to sharing selected reminders with a trusted family contact
                </span>
              </label>
              {prefs.family_sharing_enabled && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={prefs.trusted_contact_name || ""}
                    onChange={(e) =>
                      setPrefs({ ...prefs, trusted_contact_name: e.target.value })
                    }
                    placeholder="Trusted contact name"
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                  />
                  <input
                    value={prefs.trusted_contact_phone || ""}
                    onChange={(e) =>
                      setPrefs({ ...prefs, trusted_contact_phone: e.target.value })
                    }
                    placeholder="Trusted contact phone"
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => void savePrefs(prefs)}
                className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 font-semibold text-white"
              >
                Save Schedule &amp; Sharing Settings
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-[var(--emergency-red)]" />
                <h3 className="text-base font-bold">
                  Trusted &amp; Emergency Contacts (Manual Call Only)
                </h3>
              </div>
              <p className="text-[var(--text-secondary)]">
                Quick access for manual calling; never implies automatic emergency dispatch.
              </p>
              <div className="space-y-2">
                {prefs.emergency_contacts.map((ec) => (
                  <div
                    key={ec.id}
                    className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-3 py-2"
                  >
                    <div>
                      <p className="font-bold">{ec.name}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {ec.relation}
                      </p>
                    </div>
                    <a
                      href={`tel:${ec.phone}`}
                      className="rounded bg-[var(--emergency-red)] px-3 py-1 font-mono font-bold text-white"
                    >
                      Call {ec.phone}
                    </a>
                  </div>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-3 pt-2">
                <input
                  value={ecName}
                  onChange={(e) => setEcName(e.target.value)}
                  placeholder="Contact name"
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                />
                <input
                  value={ecRel}
                  onChange={(e) => setEcRel(e.target.value)}
                  placeholder="Relation"
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                />
                <div className="flex gap-1.5">
                  <input
                    value={ecPhone}
                    onChange={(e) => setEcPhone(e.target.value)}
                    placeholder="Phone"
                    className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!ecName.trim() || !ecPhone.trim()) return;
                      const nextList = [
                        ...prefs.emergency_contacts,
                        {
                          id: `ec-${Date.now()}`,
                          name: ecName.trim(),
                          relation: ecRel.trim() || "Trusted contact",
                          phone: ecPhone.trim(),
                        },
                      ];
                      setEcName("");
                      setEcRel("");
                      setEcPhone("");
                      await savePrefs({ emergency_contacts: nextList });
                    }}
                    className="rounded-lg bg-[var(--tech-blue)] px-3 py-1.5 font-semibold text-white"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
