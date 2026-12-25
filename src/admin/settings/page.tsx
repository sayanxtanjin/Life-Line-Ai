"use client";

import React, { useEffect, useState } from "react";
import { Save, Sliders } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsView } from "@/components/settings/SharedViews";
import type { AdminPlatformSettings } from "@/types/shurokkha";

export default function AdminSettingsPage() {
  const [govSettings, setGovSettings] = useState<AdminPlatformSettings | null>(
    null
  );
  const [savingGov, setSavingGov] = useState(false);
  const [govMsg, setGovMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setGovSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  const saveGovernance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!govSettings || savingGov) return;
    setSavingGov(true);
    setGovMsg(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(govSettings),
    });
    if (res.ok) {
      const data = await res.json();
      setGovSettings(data.settings);
      setGovMsg("Platform & AI governance settings saved.");
    } else {
      setGovMsg("Unable to save settings.");
    }
    setSavingGov(false);
  };

  return (
    <AppShell title="Command Center Settings">
      <div className="space-y-6">
        {govSettings && (
          <form
            onSubmit={saveGovernance}
            className="mx-auto max-w-2xl rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[var(--tech-blue)]" />
              <h2 className="text-base font-bold">
                Platform & AI Configuration (Super Admin)
              </h2>
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={govSettings.allow_guest_reporting}
                onChange={(e) =>
                  setGovSettings({
                    ...govSettings,
                    allow_guest_reporting: e.target.checked,
                  })
                }
              />
              <span>Allow guest / public emergency reporting without sign-in</span>
            </label>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={govSettings.allow_anonymous_reporting}
                onChange={(e) =>
                  setGovSettings({
                    ...govSettings,
                    allow_anonymous_reporting: e.target.checked,
                  })
                }
              />
              <span>Allow optional anonymous reporter identity masking</span>
            </label>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={govSettings.default_map_heatmap_enabled}
                onChange={(e) =>
                  setGovSettings({
                    ...govSettings,
                    default_map_heatmap_enabled: e.target.checked,
                  })
                }
              />
              <span>Enable incident-density heatmap overlay by default</span>
            </label>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                AI Uncertainty / Human-Review Disclosure Banner
              </label>
              <input
                value={govSettings.ai_uncertainty_banner}
                onChange={(e) =>
                  setGovSettings({
                    ...govSettings,
                    ai_uncertainty_banner: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Supplemental AI System Instruction Addendum
              </label>
              <textarea
                rows={2}
                value={govSettings.ai_custom_instruction}
                onChange={(e) =>
                  setGovSettings({
                    ...govSettings,
                    ai_custom_instruction: e.target.value,
                  })
                }
                placeholder="Optional jurisdiction or triage emphasis guidance..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Duplicate Detection Similarity Threshold (
                {Math.round(govSettings.duplicate_similarity_threshold * 100)}%)
              </label>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={govSettings.duplicate_similarity_threshold}
                onChange={(e) =>
                  setGovSettings({
                    ...govSettings,
                    duplicate_similarity_threshold: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingGov}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {savingGov ? "Saving..." : "Save Governance Settings"}
                </span>
              </button>
              {govMsg && (
                <span className="text-xs font-semibold text-[var(--success-green)]">
                  {govMsg}
                </span>
              )}
            </div>
          </form>
        )}

        <SettingsView />
      </div>
    </AppShell>
  );
}
