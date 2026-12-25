"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RecipientStatusBadge } from "@/components/ui/Badges";
import type { Incident, IncidentStationRoute } from "@/types/shurokkha";

export default function AdminRoutingMonitorPage() {
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [manualQueue, setManualQueue] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/routing", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRoutes(data.routes ?? []);
      setManualQueue(data.manualQueue ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const retry = async (routeId: string) => {
    setRetryingId(routeId);
    await fetch(`/api/admin/routing/${routeId}/retry`, { method: "POST" });
    await load();
    setRetryingId(null);
  };

  return (
    <AppShell title="Multi-Station Routing Monitor">
      <div className="space-y-6">
        {manualQueue.length > 0 && (
          <div className="rounded-2xl border border-[var(--warning-amber)]/45 bg-[var(--warning-amber)]/10 p-5">
            <h2 className="text-sm font-bold text-[var(--warning-amber)]">
              Manual Routing Queue ({manualQueue.length} incident
              {manualQueue.length === 1 ? "" : "s"})
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Incidents without eligible automatic station coverage or coordinates require administrator recipient assignment.
            </p>
            <div className="mt-3 space-y-2">
              {manualQueue.map((inc) => (
                <div
                  key={inc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-3 text-xs"
                >
                  <div>
                    <span className="font-bold">{inc.incident_number}</span> —{" "}
                    {inc.title}
                  </div>
                  <Link
                    href={`/admin/incidents/${inc.id}`}
                    className="rounded-lg bg-[var(--tech-blue)] px-3 py-1 font-semibold text-white"
                  >
                    Assign Stations →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">
              All Station Recipient Routes ({routes.length})
            </h2>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              Loading routing records...
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 pr-3">Incident ID</th>
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Station Type</th>
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 pr-3">Recipient Status</th>
                    <th className="py-2 pr-3">Last Error</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {routes.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-3 font-bold">
                        <Link
                          href={`/admin/incidents/${r.incident_id}`}
                          className="hover:underline"
                        >
                          {r.incident?.incident_number || r.incident_id}
                        </Link>
                      </td>
                      <td className="py-3 pr-3">{r.station?.station_name}</td>
                      <td className="py-3 pr-3 text-[var(--text-secondary)]">
                        {r.station?.station_type.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 pr-3">INTERNAL_INBOX</td>
                      <td className="py-3 pr-3">
                        <RecipientStatusBadge status={r.recipient_status} />
                      </td>
                      <td className="py-3 pr-3 max-w-[200px] truncate text-[var(--emergency-red)]">
                        {r.last_error || "—"}
                      </td>
                      <td className="py-3 flex gap-2">
                        {r.recipient_status === "FAILED" && (
                          <button
                            type="button"
                            disabled={retryingId === r.id}
                            onClick={() => retry(r.id)}
                            className="rounded bg-[var(--emergency-red)] px-2.5 py-1 font-semibold text-white"
                          >
                            {retryingId === r.id ? "..." : "Retry"}
                          </button>
                        )}
                        <Link
                          href={`/admin/routing/${r.incident_id}`}
                          className="font-semibold text-[var(--tech-blue)] hover:underline"
                        >
                          History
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
