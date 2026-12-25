"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { RecipientStatusBadge } from "@/components/ui/Badges";
import type {
  IncidentStationRoute,
  ServiceStation,
  StationMember,
} from "@/types/shurokkha";

export default function AdminStationDetailPage() {
  const params = useParams<{ id: string }>();
  const [station, setStation] = useState<ServiceStation | null>(null);
  const [members, setMembers] = useState<StationMember[]>([]);
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [radiusKm, setRadiusKm] = useState("25");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/stations/${params.id}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const d = await res.json();
      setStation(d.station);
      setMembers(d.members ?? []);
      setRoutes(d.routes ?? []);
      setRadiusKm(String(d.station.coverage_area?.radius_km ?? 25));
    }
  }, [params.id]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const updateCoverage = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/admin/stations/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        coverage_area: {
          radius_km: Number(radiusKm),
          zones: station?.coverage_area?.zones ?? [],
        },
      }),
    });
    if (res.ok) {
      setSavedMsg("Coverage updated.");
      await load();
    }
  };

  return (
    <AppShell title={station?.station_name || "Station Details"}>
      {!station ? (
        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
          Loading station...
        </p>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-bold">{station.station_name}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {station.organization_name} • {station.station_type} •{" "}
              {station.address}
            </p>

            <form onSubmit={updateCoverage} className="mt-4 flex items-end gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Coverage Radius (km)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[var(--tech-blue)] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Update Coverage
              </button>
              {savedMsg && (
                <span className="text-xs text-[var(--success-green)]">{savedMsg}</span>
              )}
            </form>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-base font-bold">
              Station Personnel ({members.length})
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex justify-between rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3"
                >
                  <span>
                    {m.profile?.full_name || m.user_id} ({m.profile?.email})
                  </span>
                  <span className="font-semibold">{m.station_role}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-base font-bold">
              Recipient Routing History ({routes.length})
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {routes.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3"
                >
                  <div>
                    <span className="font-bold">
                      {r.incident?.incident_number || r.incident_id}
                    </span>{" "}
                    — {r.routing_reason}
                  </div>
                  <RecipientStatusBadge status={r.recipient_status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
