"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, List, Map as MapIcon, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import {
  CategoryBadge,
  OverallStatusBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import {
  INCIDENT_CATEGORIES,
  type Incident,
  type ServiceStation,
} from "@/types/shurokkha";

const EmergencyMap = dynamic(() => import("@/components/maps/EmergencyMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)]">
      Loading incidents map...
    </div>
  ),
});

export default function UserIncidentsPage() {
  const { dict } = useApp();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
    });
    if (search.trim()) params.set("search", search.trim());
    if (category) params.set("category", category);
    if (severity) params.set("severity", severity);
    if (status) params.set("status", status);

    const [incRes, stRes] = await Promise.all([
      fetch(`/api/incidents?${params.toString()}`, { cache: "no-store" }),
      fetch("/api/stations", { cache: "no-store" }),
    ]);

    if (incRes.ok) {
      const data = await incRes.json();
      setIncidents(data.incidents ?? []);
      setTotalPages(data.totalPages ?? 1);
      setTotalCount(data.total ?? 0);
    }
    if (stRes.ok) {
      const sData = await stRes.json();
      setStations(sData.stations ?? []);
    }
    setLoading(false);
  }, [page, search, category, severity, status]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const kpis = useMemo(() => {
    const active = incidents.filter(
      (i) => i.overall_status !== "RESOLVED" && i.overall_status !== "CLOSED" && i.overall_status !== "REJECTED"
    ).length;
    const critical = incidents.filter(
      (i) => i.severity === "CRITICAL" || i.severity === "HIGH"
    ).length;
    const resolved = incidents.filter(
      (i) => i.overall_status === "RESOLVED" || i.overall_status === "CLOSED"
    ).length;
    return { total: totalCount, active, critical, resolved };
  }, [incidents, totalCount]);

  return (
    <AppShell
      title={dict.nav.incidents}
      onSearchSubmit={(q) => {
        setSearch(q);
        setPage(1);
      }}
    >
      <div className="space-y-6">
        {/* Header & Quick KPIs */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div>
            <h2 className="text-lg font-bold">{dict.nav.incidents}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Track your submitted emergency incidents, AI triage assessments, and multi-station coordination progress.
            </p>
          </div>
          <Link
            href="/report"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--emergency-red)] px-4 py-2.5 text-xs font-bold text-white shadow hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>{dict.nav.reportEmergency}</span>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: dict.citizen.totalReports, value: kpis.total, Icon: AlertTriangle },
            { label: dict.citizen.pendingRouted, value: kpis.active, Icon: Clock },
            { label: dict.severities.CRITICAL, value: kpis.critical, Icon: AlertTriangle },
            { label: dict.citizen.resolved, value: kpis.resolved, Icon: CheckCircle2 },
          ].map(({ label, value, Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>{label}</span>
                <Icon className="h-4 w-4 text-[var(--tech-blue)]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold">{value}</p>
            </div>
          ))}
        </div>

        {/* Filters & View Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={dict.common.search}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
            />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
            >
              <option value="">{dict.citizen.allCategories}</option>
              {INCIDENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {dict.categories[c]}
                </option>
              ))}
            </select>
            <select
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
            >
              <option value="">All Severities</option>
              <option value="CRITICAL">{dict.severities.CRITICAL}</option>
              <option value="HIGH">{dict.severities.HIGH}</option>
              <option value="MEDIUM">{dict.severities.MEDIUM}</option>
              <option value="LOW">{dict.severities.LOW}</option>
              <option value="UNKNOWN">{dict.severities.UNKNOWN}</option>
            </select>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
            >
              <option value="">{dict.citizen.allStatuses}</option>
              <option value="SUBMITTED">{dict.statuses.SUBMITTED}</option>
              <option value="ROUTED">{dict.statuses.ROUTED}</option>
              <option value="AWAITING_MULTI_STATION_REVIEW">
                {dict.statuses.AWAITING_MULTI_STATION_REVIEW}
              </option>
              <option value="MULTI_STATION_REVIEW_STARTED">
                {dict.statuses.MULTI_STATION_REVIEW_STARTED}
              </option>
              <option value="RESOLVED">{dict.statuses.RESOLVED}</option>
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold ${
                viewMode === "list" ? "bg-[var(--tech-blue)] text-white" : ""
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold ${
                viewMode === "map" ? "bg-[var(--tech-blue)] text-white" : ""
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" /> Map
            </button>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
            {dict.common.loading}
          </div>
        ) : viewMode === "map" ? (
          <EmergencyMap
            incidents={incidents}
            stations={stations}
            detailBasePath="/incidents"
          />
        ) : incidents.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
            <p>{dict.citizen.noReportsYet}</p>
            <Link
              href="/report"
              className="mt-3 inline-block rounded-lg bg-[var(--emergency-red)] px-4 py-2 font-semibold text-white"
            >
              {dict.citizen.submitAReport}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {incidents.map((inc) => (
              <div
                key={inc.id}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{inc.incident_number}</span>
                      <CategoryBadge category={inc.category} />
                      <SeverityBadge severity={inc.severity} />
                      <OverallStatusBadge status={inc.overall_status} />
                    </div>
                    <p className="mt-1.5 text-sm font-semibold">{inc.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {inc.ai_summary || inc.description}
                    </p>
                  </div>
                  <Link
                    href={`/incidents/${inc.id}`}
                    className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    {dict.citizen.trackProgress}
                  </Link>
                </div>

                {(inc.routes ?? []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-color)] pt-3">
                    {(inc.routes ?? []).map((r) => (
                      <div
                        key={r.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs"
                      >
                        <span className="font-medium">
                          {r.station?.station_name || r.station_id}
                        </span>
                        <RecipientStatusBadge status={r.recipient_status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && viewMode === "list" && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border border-[var(--border-color)] px-3 py-1 disabled:opacity-40"
            >
              {dict.citizen.previous}
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-[var(--border-color)] px-3 py-1 disabled:opacity-40"
            >
              {dict.citizen.next}
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
