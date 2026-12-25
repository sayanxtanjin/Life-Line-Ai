"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { OverallStatusBadge, RecipientStatusBadge } from "@/components/ui/Badges";
import type { Incident, IncidentStationRoute } from "@/types/shurokkha";

export default function AdminRoutingDetailPage() {
  const params = useParams<{ id: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);

  useEffect(() => {
    fetch(`/api/incidents/${params.id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setIncident(d.incident);
          setRoutes(d.routes ?? []);
        }
      });
  }, [params.id]);

  return (
    <AppShell title={`Routing History • ${incident?.incident_number || ""}`}>
      <div className="space-y-5">
        {incident && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
            <div>
              <h2 className="text-base font-bold">{incident.incident_number}</h2>
              <p className="text-xs text-[var(--text-secondary)]">{incident.title}</p>
            </div>
            <div className="flex items-center gap-3">
              <OverallStatusBadge status={incident.overall_status} />
              <Link
                href={`/admin/incidents/${incident.id}`}
                className="rounded-lg bg-[var(--tech-blue)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Open Incident
              </Link>
            </div>
          </div>
        )}

        {routes.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{r.station?.station_name}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {r.routing_reason}
                </p>
              </div>
              <RecipientStatusBadge status={r.recipient_status} />
            </div>

            <div className="text-xs">
              <p className="font-bold">Delivery Events:</p>
              {(r.delivery_events ?? []).length === 0 ? (
                <p className="text-[var(--text-secondary)]">No delivery events.</p>
              ) : (
                <div className="mt-1.5 space-y-1">
                  {(r.delivery_events ?? []).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2"
                    >
                      <span className="font-semibold">{ev.event_type}</span> •{" "}
                      <span>{ev.delivery_channel}</span> •{" "}
                      <span>{ev.delivery_status}</span> •{" "}
                      <span className="text-[var(--text-muted)]">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                      {ev.error_message && (
                        <p className="mt-0.5 text-[var(--emergency-red)]">
                          {ev.error_message}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
