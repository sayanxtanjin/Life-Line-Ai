"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  INCIDENT_CATEGORIES,
  STATION_TYPES,
  type IncidentCategory,
  type RoutingRule,
  type StationType,
} from "@/types/shurokkha";

export default function AdminRoutingRulesPage() {
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [ruleName, setRuleName] = useState("");
  const [category, setCategory] = useState<IncidentCategory>("FIRE");
  const [stationType, setStationType] = useState<StationType>("FIRE_SERVICE");
  const [keywords, setKeywords] = useState("");
  const [priority, setPriority] = useState("50");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/routing-rules", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRules(data.rules ?? []);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const kwList = keywords
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await fetch("/api/admin/routing-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rule_name: ruleName,
        incident_category: category,
        station_type: stationType,
        routing_conditions: kwList.length > 0 ? { role: "conditional", keywords: kwList } : { role: "primary" },
        require_location: true,
        allow_multiple_recipients: true,
        enabled: true,
        priority: Number(priority),
      }),
    });
    setRuleName("");
    setKeywords("");
    await load();
  };

  const toggleRule = async (rule: RoutingRule) => {
    await fetch(`/api/admin/routing-rules/${rule.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    await load();
  };

  return (
    <AppShell title="Authorized Routing Rules">
      <div className="space-y-6">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3"
        >
          <h2 className="text-base font-bold">Add Routing Rule</h2>
          <div className="grid gap-3 sm:grid-cols-5">
            <input
              required
              placeholder="Rule Name"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as IncidentCategory)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            >
              {INCIDENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={stationType}
              onChange={(e) => setStationType(e.target.value as StationType)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            >
              {STATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              placeholder="Priority"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <input
              placeholder="Optional conditional keywords (comma separated, e.g. fire, trapped)"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Create Rule
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2 pr-3">Rule</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Target Station Type</th>
                <th className="py-2 pr-3">Conditions</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-3 font-bold">{r.rule_name}</td>
                  <td className="py-3 pr-3">{r.incident_category}</td>
                  <td className="py-3 pr-3">{r.station_type}</td>
                  <td className="py-3 pr-3 text-[var(--text-secondary)]">
                    {r.routing_conditions?.keywords?.length
                      ? `Keywords: ${r.routing_conditions.keywords.join(", ")}`
                      : r.routing_conditions?.role || "Always"}
                  </td>
                  <td className="py-3 pr-3">{r.priority}</td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => toggleRule(r)}
                      className={`rounded px-2.5 py-1 font-semibold ${
                        r.enabled
                          ? "bg-[var(--success-green)]/15 text-[var(--success-green)]"
                          : "bg-[var(--unknown-gray)]/15 text-[var(--text-secondary)]"
                      }`}
                    >
                      {r.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
