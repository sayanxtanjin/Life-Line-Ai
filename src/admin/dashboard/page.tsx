"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  GitFork,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  OverallStatusBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import { useApp } from "@/components/providers/AppProviders";
import type { AnalyticsResponse } from "@/components/charts/AnalyticsDashboardView";
import type { Incident, IncidentStationRoute } from "@/types/shurokkha";

export default function AdminDashboardPage() {
  const { dict } = useApp();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sevFilter, setSevFilter] = useState<string>("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    const [aRes, iRes, rRes] = await Promise.all([
      fetch("/api/analytics?range=30d", { cache: "no-store" }),
      fetch(`/api/incidents?limit=15&search=${encodeURIComponent(search)}`, {
        cache: "no-store",
      }),
      fetch("/api/admin/routing", { cache: "no-store" }),
    ]);
    if (aRes.ok) setAnalytics(await aRes.json());
    if (iRes.ok) {
      const iData = await iRes.json();
      setIncidents(iData.incidents ?? []);
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoutes(rData.routes ?? []);
    }
    setLoading(false);
  }, [search]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  const s = analytics?.summary;
  const kpis = [
    { label: dict.admin.kpis.total, value: s?.totalIncidents ?? 0, Icon: ShieldAlert, color: "text-[var(--tech-blue)]" },
    { label: dict.admin.kpis.pending, value: s?.pendingReview ?? 0, Icon: Clock, color: "text-[var(--warning-amber)]" },
    { label: dict.admin.kpis.critical, value: s?.criticalIncidents ?? 0, Icon: AlertOctagon, color: "text-[var(--emergency-red)]" },
    { label: dict.admin.kpis.activeRouting, value: s?.activeRouting ?? 0, Icon: GitFork, color: "text-[var(--tech-blue)]" },
    { label: dict.admin.kpis.awaitingAck, value: s?.awaitingAcknowledgement ?? 0, Icon: AlertTriangle, color: "text-[var(--warning-amber)]" },
    { label: dict.admin.kpis.multiStation, value: s?.multiStationIncidents ?? 0, Icon: GitFork, color: "text-indigo-400" },
    { label: dict.admin.kpis.failures, value: s?.deliveryFailures ?? 0, Icon: XCircle, color: "text-[var(--emergency-red)]" },
    { label: dict.admin.kpis.resolved, value: s?.resolvedIncidents ?? 0, Icon: CheckCircle2, color: "text-[var(--success-green)]" },
  ];

  const featuredIncident =
    incidents.find((i) => i.severity === "CRITICAL") || incidents[0] || null;
  const featuredRoutes = featuredIncident?.routes ?? [];
  const filteredIncidents =
    sevFilter === "ALL"
      ? incidents
      : incidents.filter((i) => i.severity === sevFilter);

  return (
    <AppShell title={dict.nav.commandCenter} onSearchSubmit={setSearch}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tech-blue)]">
              {dict.admin.title}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> {dict.admin.refresh}
            </button>
            <Link
              href="/admin/map"
              className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              {dict.admin.openMap}
            </Link>
          </div>
        </div>

        {/* 8 KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(({ label, value, Icon, color }) => (
            <div
              key={label}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {label}
                </span>
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {/* Stitch AI Triage & Multi-Station Router Panel */}
        {featuredIncident && (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold">
                  AI Triage &amp; Multi-Station Router
                </h2>
                <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--tech-blue)]">
                  AI Powered
                </span>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">
                Rule-Based Multi-Agency Engine
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-12 items-stretch">
              {/* Col 1: Selected Priority Incident */}
              <div className="md:col-span-4 flex flex-col justify-between gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                    {featuredIncident.incident_number}
                  </span>
                  <SeverityBadge severity={featuredIncident.severity} />
                </div>
                <div>
                  <p className="text-sm font-bold line-clamp-1">
                    {featuredIncident.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] line-clamp-1">
                    {featuredIncident.location_description || "Coordinates attached"} •{" "}
                    {new Date(featuredIncident.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="space-y-1 border-t border-[var(--border-color)] pt-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Severity Level</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {featuredIncident.severity}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                    <div
                      className={`h-full rounded-full ${
                        featuredIncident.severity === "CRITICAL"
                          ? "w-11/12 bg-[var(--emergency-red)]"
                          : featuredIncident.severity === "HIGH"
                            ? "w-3/4 bg-orange-500"
                            : "w-1/2 bg-[var(--tech-blue)]"
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Col 2: Routed Service Stations */}
              <div className="md:col-span-5 flex flex-col gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Routed Stations ({featuredRoutes.length})
                </p>
                {featuredRoutes.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--warning-amber)]">
                    Awaiting manual station routing
                  </div>
                ) : (
                  featuredRoutes.slice(0, 3).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {r.station?.station_name || r.station_id}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                          {r.station?.station_type.replace(/_/g, " ")}
                        </p>
                      </div>
                      <RecipientStatusBadge status={r.recipient_status} />
                    </div>
                  ))
                )}
              </div>

              {/* Col 3: Rule Match Ring & Inspect CTA */}
              <div className="md:col-span-3 flex flex-col items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 text-center">
                <div className="relative flex h-20 w-20 items-center justify-center">
                  <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      stroke="var(--border-color)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      stroke="var(--success-green)"
                      strokeWidth="3"
                      strokeDasharray={`${featuredRoutes.length > 0 ? 95 : 40} 100`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="font-mono text-sm font-bold tabular-nums">
                    {featuredRoutes.length > 0 ? "95%" : "HOLD"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Rule Match • Human Review Req
                </p>
                <Link
                  href={`/admin/incidents/${featuredIncident.id}`}
                  className="w-full rounded-lg bg-[var(--tech-blue)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  Inspect &amp; Route →
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3">
              <div className="flex flex-wrap gap-1.5">
                {["ALL", "CRITICAL", "HIGH", "MEDIUM"].map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSevFilter(sev)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      sevFilter === sev
                        ? "bg-[var(--tech-blue)] text-white"
                        : "border border-[var(--border-color)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {sev === "ALL" ? `All (${incidents.length})` : sev}
                  </button>
                ))}
              </div>
              <Link
                href="/admin/incidents"
                className="text-xs font-semibold text-[var(--tech-blue)] underline"
              >
                {dict.admin.manageAllIncidents}
              </Link>
            </div>
          </div>
        )}

        {/* Recent Incidents Table */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">{dict.admin.recentIncidents}</h2>
            <Link
              href="/admin/incidents"
              className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              {dict.admin.manageAllIncidents}
            </Link>
          </div>

          {loading && incidents.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              Loading command center...
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 pr-3">Incident ID</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Location</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Overall Status</th>
                    <th className="py-2 pr-3">Stations</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {filteredIncidents.map((inc) => (
                    <tr key={inc.id} className="hover:bg-[var(--bg-elevated)]/50">
                      <td className="py-3 pr-3 font-mono font-bold tabular-nums">
                        {inc.incident_number}
                        <div className="max-w-[200px] truncate text-[11px] font-normal text-[var(--text-secondary)]">
                          {inc.title}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <CategoryBadge category={inc.category} />
                      </td>
                      <td className="py-3 pr-3 max-w-[160px] truncate text-[var(--text-secondary)]">
                        {inc.location_description || "No address"}
                      </td>
                      <td className="py-3 pr-3">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="py-3 pr-3">
                        <OverallStatusBadge status={inc.overall_status} />
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {(inc.routes ?? []).length === 0 ? (
                            <span className="text-[11px] text-[var(--warning-amber)]">
                              Unrouted
                            </span>
                          ) : (
                            (inc.routes ?? []).map((r) => (
                              <span
                                key={r.id}
                                className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px]"
                              >
                                {r.station?.station_name.split("—")[0].trim()} (
                                {r.recipient_status})
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/admin/incidents/${inc.id}`}
                          className="font-semibold text-[var(--tech-blue)] hover:underline"
                        >
                          Inspect →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Routing Monitor Snapshot */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">{dict.admin.liveRoutingMonitor}</h2>
            <Link
              href="/admin/routing"
              className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              {dict.admin.openFullRouting}
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2 pr-3">Incident</th>
                  <th className="py-2 pr-3">Station</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Recipient Status</th>
                  <th className="py-2">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {routes.slice(0, 8).map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold tabular-nums">
                      {r.incident?.incident_number || r.incident_id}
                    </td>
                    <td className="py-2.5 pr-3">
                      {r.station?.station_name || r.station_id}
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--text-secondary)]">
                      {r.station?.station_type.replace(/_/g, " ")}
                    </td>
                    <td className="py-2.5 pr-3">
                      <RecipientStatusBadge status={r.recipient_status} />
                    </td>
                    <td className="py-2.5">
                      <Link
                        href={`/admin/routing/${r.incident_id}`}
                        className="font-semibold text-[var(--tech-blue)] hover:underline"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
