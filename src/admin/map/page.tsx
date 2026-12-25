"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Flame, List, Map as MapIcon } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  OverallStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type { Incident, ServiceStation } from "@/types/shurokkha";

const EmergencyMap = dynamic(() => import("@/components/maps/EmergencyMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[520px] items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)]">
      Loading interactive emergency map...
    </div>
  ),
});

export default function AdminMapPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("");
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [queueTab, setQueueTab] = useState<"emergencies" | "stations">(
    "emergencies"
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/incidents?limit=100", { cache: "no-store" }),
      fetch("/api/stations", { cache: "no-store" }),
    ]).then(async ([iRes, sRes]) => {
      if (iRes.ok) {
        const d = await iRes.json();
        setIncidents(d.incidents ?? []);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        setStations(d.stations ?? []);
      }
    });
  }, []);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((i) => {
      if (category && i.category !== category) return false;
      if (severity && i.severity !== severity) return false;
      if (status && i.overall_status !== status) return false;
      if (verificationFilter && i.verification_status !== verificationFilter) {
        return false;
      }
      return true;
    });
  }, [incidents, category, severity, status, verificationFilter]);

  const queueTelemetry = useMemo(() => {
    const active = incidents.filter(
      (i) => i.overall_status !== "RESOLVED" && i.overall_status !== "CLOSED"
    ).length;
    const routed = incidents.filter((i) => (i.routes ?? []).length > 0).length;
    const unacked = incidents.filter((i) =>
      (i.routes ?? []).some((r) =>
        ["QUEUED", "SENT", "DELIVERED"].includes(r.recipient_status)
      )
    ).length;
    const activeStations = stations.filter(
      (s) => s.station_status === "ACTIVE"
    ).length;
    return { active, routed, activeStations, unacked };
  }, [incidents, stations]);

  return (
    <AppShell title="Live Operations Map">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Stitch Left Telemetry & Queue Drawer */}
        <section
          aria-label="Operations Queue and Filters"
          className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] lg:col-span-4 xl:col-span-3"
        >
          {/* 4-Column Compact Telemetry Strip */}
          <div className="grid grid-cols-4 border-b border-[var(--border-color)]">
            <div className="border-r border-[var(--border-color)] p-2.5 text-center">
              <p className="font-mono text-sm font-bold tabular-nums text-[var(--emergency-red)]">
                {queueTelemetry.active}
              </p>
              <p className="font-mono text-[10px] text-[var(--text-muted)]">
                ACTIVE
              </p>
            </div>
            <div className="border-r border-[var(--border-color)] p-2.5 text-center">
              <p className="font-mono text-sm font-bold tabular-nums text-[var(--success-green)]">
                {queueTelemetry.routed}
              </p>
              <p className="font-mono text-[10px] text-[var(--text-muted)]">
                ROUTED
              </p>
            </div>
            <div className="border-r border-[var(--border-color)] p-2.5 text-center">
              <p className="font-mono text-sm font-bold tabular-nums text-[var(--tech-blue)]">
                {queueTelemetry.activeStations}
              </p>
              <p className="font-mono text-[10px] text-[var(--text-muted)]">
                STATIONS
              </p>
            </div>
            <div className="p-2.5 text-center">
              <p className="font-mono text-sm font-bold tabular-nums text-[var(--warning-amber)]">
                {queueTelemetry.unacked}
              </p>
              <p className="font-mono text-[10px] text-[var(--text-muted)]">
                UNACKED
              </p>
            </div>
          </div>

          {/* 2-Tab Switcher: EMERGENCIES | STATIONS */}
          <div className="grid grid-cols-2 border-b border-[var(--border-color)] text-xs font-bold">
            <button
              type="button"
              onClick={() => setQueueTab("emergencies")}
              className={`border-b-2 py-2.5 transition-colors ${
                queueTab === "emergencies"
                  ? "border-[var(--emergency-red)] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-secondary)]"
              }`}
            >
              EMERGENCIES ({filteredIncidents.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab("stations")}
              className={`border-b-2 py-2.5 transition-colors ${
                queueTab === "stations"
                  ? "border-[var(--tech-blue)] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-secondary)]"
              }`}
            >
              STATIONS ({stations.length})
            </button>
          </div>

          <div className="max-h-[460px] flex-1 space-y-2 overflow-y-auto p-3">
            {queueTab === "emergencies" ? (
              filteredIncidents.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  No matching incidents.
                </p>
              ) : (
                filteredIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/admin/incidents/${inc.id}`}
                    className="block rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs transition hover:border-[var(--tech-blue)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold">
                        {inc.incident_number}
                      </span>
                      <SeverityBadge severity={inc.severity} />
                    </div>
                    <p className="mt-1 truncate font-semibold">{inc.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                      {inc.location_description || "Location pending"}
                    </p>
                  </Link>
                ))
              )
            ) : (
              stations.map((st) => (
                <Link
                  key={st.id}
                  href={`/admin/stations/${st.id}`}
                  className="block rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs transition hover:border-[var(--tech-blue)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold">{st.station_name}</span>
                    <span className="font-mono text-[10px] text-[var(--success-green)]">
                      {st.station_status}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                    {st.station_type.replace(/_/g, " ")} • {st.address}
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Stitch Right Map Workspace */}
        <section className="space-y-3 lg:col-span-8 xl:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-3.5">
            <div className="flex flex-wrap gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="">All Categories</option>
                <option value="FIRE">Fire</option>
                <option value="ROAD_ACCIDENT">Road Accident</option>
                <option value="MEDICAL">Medical</option>
                <option value="FLOOD">Flood</option>
                <option value="NATURAL_DISASTER">Natural Disaster</option>
                <option value="INFRASTRUCTURE">Infrastructure</option>
                <option value="PUBLIC_SAFETY">Public Safety</option>
                <option value="RESCUE">Rescue</option>
                <option value="ENVIRONMENTAL">Environmental</option>
              </select>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="">All Severities</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
                <option value="UNKNOWN">Unknown</option>
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="">All Statuses</option>
                <option value="ROUTED">Routed</option>
                <option value="AWAITING_MULTI_STATION_REVIEW">
                  Awaiting Multi-Station Review
                </option>
                <option value="MULTI_STATION_REVIEW_STARTED">
                  Multi-Station Review Started
                </option>
                <option value="RESOLVED">Resolved</option>
              </select>
              <select
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="">All Verification States</option>
                <option value="VERIFIED">Verified Incidents Only</option>
                <option value="PENDING">Unverified Citizen Reports</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHeatmap((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  showHeatmap
                    ? "border-[var(--emergency-red)] bg-[var(--emergency-red)]/15 text-[var(--emergency-red)]"
                    : "border-[var(--border-color)] bg-[var(--bg-elevated)]"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{showHeatmap ? "Heatmap: ON" : "Heatmap: OFF"}</span>
              </button>
              <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold ${
                    viewMode === "map" ? "bg-[var(--tech-blue)] text-white" : ""
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" /> Map
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold ${
                    viewMode === "list" ? "bg-[var(--tech-blue)] text-white" : ""
                  }`}
                >
                  <List className="h-3.5 w-3.5" /> List
                </button>
              </div>
            </div>
          </div>

          {/* Severity & Map Integrity Legend */}
          <div className="flex flex-wrap gap-4 px-1 text-xs text-[var(--text-secondary)]">
            <span>● Red: Critical</span>
            <span>● Orange: High</span>
            <span>● Yellow: Medium</span>
            <span>● Blue: Low</span>
            <span>● Gray: Unknown</span>
            <span className="font-semibold text-[var(--success-green)]">
              ○ Solid Green Ring: Admin-Verified
            </span>
            <span className="font-semibold text-[var(--warning-amber)]">
              ◌ Dashed Ring: Unverified Citizen Report
            </span>
            <span>■ Badges: Registered Stations</span>
          </div>

          {viewMode === "map" ? (
            <EmergencyMap
              incidents={filteredIncidents}
              stations={stations}
              detailBasePath="/admin/incidents"
              showHeatmap={showHeatmap}
            />
          ) : (
            <div className="space-y-2.5">
              {filteredIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold">
                        {inc.incident_number}
                      </span>
                      <CategoryBadge category={inc.category} />
                      <SeverityBadge severity={inc.severity} />
                      <OverallStatusBadge status={inc.overall_status} />
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      {inc.location_description ||
                        `${inc.latitude ?? "?"}, ${inc.longitude ?? "?"}`}
                    </p>
                  </div>
                  <Link
                    href={`/admin/incidents/${inc.id}`}
                    className="font-semibold text-[var(--tech-blue)] hover:underline"
                  >
                    Open Details →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
