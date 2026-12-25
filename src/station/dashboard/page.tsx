"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Inbox,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import { useApp } from "@/components/providers/AppProviders";
import type { IncidentStationRoute, ServiceStation } from "@/types/shurokkha";

export default function StationDashboardPage() {
  const { dict } = useApp();
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/stations?scope=mine", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setStations(data.stations ?? []);
      setRoutes(data.routes ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [load]);

  const stats = useMemo(() => {
    return {
      total: routes.length,
      awaitingAck: routes.filter((r) =>
        ["QUEUED", "SENT", "DELIVERED"].includes(r.recipient_status)
      ).length,
      underReview: routes.filter((r) =>
        ["ACKNOWLEDGED", "UNDER_REVIEW"].includes(r.recipient_status)
      ).length,
      accepted: routes.filter((r) => r.recipient_status === "ACCEPTED").length,
      infoRequested: routes.filter(
        (r) => r.recipient_status === "INFORMATION_REQUESTED"
      ).length,
      completed: routes.filter((r) => r.recipient_status === "COMPLETED").length,
      failed: routes.filter((r) => r.recipient_status === "FAILED").length,
    };
  }, [routes]);

  const station = stations[0];

  return (
    <AppShell title={station ? `${station.station_name}` : dict.nav.dashboard}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tech-blue)]">
              {station?.station_type.replace(/_/g, " ") || "SERVICE STATION"} {dict.station.portalSuffix}
            </p>
            <h2 className="mt-1 text-xl font-bold">
              {station?.station_name || "Assigned Service Station"}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {station?.address} • {station?.station_status} (
              {station?.verification_status})
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> {dict.admin.refresh}
            </button>
            <Link
              href="/station/inbox"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
            >
              <Inbox className="h-3.5 w-3.5" /> {dict.station.openInbox}
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: dict.station.totalReceived, value: stats.total, Icon: Inbox },
            { label: dict.station.awaitingAck, value: stats.awaitingAck, Icon: Clock },
            { label: dict.station.underReview, value: stats.underReview, Icon: Activity },
            { label: dict.station.infoRequested, value: stats.infoRequested, Icon: HelpCircle },
            { label: dict.station.accepted, value: stats.accepted, Icon: CheckCircle2 },
            { label: dict.station.completed, value: stats.completed, Icon: CheckCircle2 },
            { label: dict.station.failedDeliveries, value: stats.failed, Icon: AlertTriangle },
          ].map(({ label, value, Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>{label}</span>
                <Icon className="h-4 w-4 text-[var(--tech-blue)]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold">{dict.station.latestRouted}</h3>
            <Link
              href="/station/inbox"
              className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              {dict.station.viewFullInbox}
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              Loading station queue...
            </p>
          ) : routes.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              No incidents routed to your station yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 pr-3">Incident</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Station Status</th>
                    <th className="py-2 pr-3">Routing Reason</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {routes.slice(0, 10).map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-3 font-mono font-bold tabular-nums">
                        {r.incident?.incident_number || r.incident_id}
                        <div className="font-sans max-w-[200px] truncate text-[11px] font-normal text-[var(--text-secondary)]">
                          {r.incident?.title}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        {r.incident && <CategoryBadge category={r.incident.category} />}
                      </td>
                      <td className="py-3 pr-3">
                        {r.incident && <SeverityBadge severity={r.incident.severity} />}
                      </td>
                      <td className="py-3 pr-3">
                        <RecipientStatusBadge status={r.recipient_status} />
                      </td>
                      <td className="py-3 pr-3 max-w-[220px] truncate text-[var(--text-secondary)]">
                        {r.routing_reason}
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/station/incidents/${r.incident_id}`}
                          className="font-semibold text-[var(--tech-blue)] hover:underline"
                        >
                          {dict.station.openReview}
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
