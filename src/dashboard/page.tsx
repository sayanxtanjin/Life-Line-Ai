"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  FilePlus2,
  HelpCircle,
  ImagePlus,
  MapPin,
  Mic,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import {
  CategoryBadge,
  OverallStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type { Incident } from "@/types/shurokkha";

export default function CitizenDashboardPage() {
  const { user, unreadCount, dict } = useApp();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/incidents?limit=50", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setIncidents(data.incidents ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void fetchReports();
    });
  }, []);

  const stats = useMemo(() => {
    const total = incidents.length;
    const pending = incidents.filter((i) =>
      ["SUBMITTED", "AI_ANALYZED", "PENDING_MANUAL_ROUTING", "ROUTED"].includes(
        i.overall_status
      )
    ).length;
    const underReview = incidents.filter((i) =>
      [
        "AWAITING_MULTI_STATION_REVIEW",
        "MULTI_STATION_REVIEW_STARTED",
        "PARTIAL_STATION_REVIEW_COMPLETED",
        "REQUIRED_STATION_REVIEWS_COMPLETED",
        "IN_PROGRESS",
      ].includes(i.overall_status)
    ).length;
    const infoRequested = incidents.filter((i) =>
      (i.routes ?? []).some(
        (r) => r.recipient_status === "INFORMATION_REQUESTED"
      )
    ).length;
    const resolved = incidents.filter((i) =>
      ["RESOLVED", "CLOSED"].includes(i.overall_status)
    ).length;
    return { total, pending, underReview, infoRequested, resolved };
  }, [incidents]);

  const filtered = useMemo(() => {
    return incidents.filter((i) => {
      if (statusFilter && i.overall_status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          i.incident_number.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          (i.location_description || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [incidents, search, statusFilter]);

  return (
    <AppShell title={dict.nav.dashboard} onSearchSubmit={setSearch}>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tech-blue)]">
              {dict.citizen.portalTag}
            </p>
            <h2 className="mt-1 text-xl font-bold">
              {dict.citizen.welcome} {user?.full_name}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.citizen.unreadPrefix} {unreadCount} {dict.citizen.unreadSuffix}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/notifications"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold hover:border-[var(--tech-blue)]"
            >
              <Bell className="h-4 w-4 text-[var(--tech-blue)]" />
              <span>{dict.nav.notifications} ({unreadCount})</span>
            </Link>
            <Link
              href="/report"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--emergency-red)] px-5 py-2.5 text-sm font-bold text-white shadow hover:opacity-90"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{dict.nav.reportEmergency}</span>
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: dict.citizen.totalReports, value: stats.total, Icon: AlertTriangle, color: "text-[var(--tech-blue)]" },
            { label: dict.citizen.pendingRouted, value: stats.pending, Icon: Clock, color: "text-[var(--warning-amber)]" },
            { label: dict.citizen.underReview, value: stats.underReview, Icon: ArrowRight, color: "text-indigo-400" },
            { label: dict.citizen.infoRequested, value: stats.infoRequested, Icon: HelpCircle, color: "text-[var(--emergency-red)]" },
            { label: dict.citizen.resolved, value: stats.resolved, Icon: CheckCircle2, color: "text-[var(--success-green)]" },
          ].map(({ label, value, Icon, color }) => (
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

        {/* Stitch Multimodal Quick Actions Strip */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/report"
            className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 transition-colors duration-150 hover:border-[var(--tech-blue)]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--tech-blue)]/15 text-[var(--tech-blue)]">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold">{dict.report.voiceTitle}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Bangla / English voice intake
              </p>
            </div>
          </Link>
          <Link
            href="/report#image-upload"
            className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 transition-colors duration-150 hover:border-[var(--tech-blue)]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--emergency-red)]/15 text-[var(--emergency-red)]">
              <ImagePlus className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold">{dict.landing.imageReportCta}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                AI single-image urgency triage
              </p>
            </div>
          </Link>
          <Link
            href="/incidents"
            className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 transition-colors duration-150 hover:border-[var(--tech-blue)]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--success-green)]/15 text-[var(--success-green)]">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold">{dict.nav.incidents}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Live list &amp; map incident tracking
              </p>
            </div>
          </Link>
        </div>

        {/* Recent Reports Table */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="text-base font-bold">{dict.citizen.recentReports}</h3>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={dict.citizen.searchPlaceholder}
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="">{dict.citizen.allStatuses}</option>
                <option value="SUBMITTED">{dict.statuses.SUBMITTED}</option>
                <option value="ROUTED">{dict.statuses.ROUTED}</option>
                <option value="AWAITING_MULTI_STATION_REVIEW">{dict.statuses.AWAITING_MULTI_STATION_REVIEW}</option>
                <option value="MULTI_STATION_REVIEW_STARTED">{dict.statuses.MULTI_STATION_REVIEW_STARTED}</option>
                <option value="PARTIAL_STATION_REVIEW_COMPLETED">{dict.statuses.PARTIAL_STATION_REVIEW_COMPLETED}</option>
                <option value="REQUIRED_STATION_REVIEWS_COMPLETED">{dict.statuses.REQUIRED_STATION_REVIEWS_COMPLETED}</option>
                <option value="RESOLVED">{dict.statuses.RESOLVED}</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              {dict.citizen.loadingReports}
            </p>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                {dict.citizen.noReportsYet}
              </p>
              <Link
                href="/report"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
              >
                {dict.citizen.submitAReport}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2.5 pr-3 font-semibold">{dict.citizen.colIncidentId}</th>
                    <th className="py-2.5 pr-3 font-semibold">{dict.citizen.colCategory}</th>
                    <th className="py-2.5 pr-3 font-semibold">{dict.citizen.colDate}</th>
                    <th className="py-2.5 pr-3 font-semibold">{dict.citizen.colSeverity}</th>
                    <th className="py-2.5 pr-3 font-semibold">{dict.citizen.colStatus}</th>
                    <th className="py-2.5 pr-3 font-semibold">{dict.citizen.colStations}</th>
                    <th className="py-2.5 font-semibold">{dict.citizen.colAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {filtered.map((inc) => (
                    <tr key={inc.id} className="hover:bg-[var(--bg-elevated)]/60">
                      <td className="py-3 pr-3 font-bold">
                        <div className="font-mono tabular-nums">{inc.incident_number}</div>
                        <div className="max-w-[200px] truncate text-[11px] font-normal text-[var(--text-secondary)]">
                          {inc.title}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <CategoryBadge category={inc.category} />
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-[var(--text-secondary)]">
                        {new Date(inc.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 pr-3">
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td className="py-3 pr-3">
                        <OverallStatusBadge status={inc.overall_status} />
                      </td>
                      <td className="py-3 pr-3 font-semibold">
                        {(inc.routes ?? []).length} {dict.citizen.stationsCountSuffix}
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/my-reports/${inc.id}`}
                          className="font-semibold text-[var(--tech-blue)] hover:underline"
                        >
                          {dict.common.viewDetails} →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
