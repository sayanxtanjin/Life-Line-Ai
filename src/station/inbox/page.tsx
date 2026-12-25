"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type { IncidentStationRoute } from "@/types/shurokkha";

const INBOX_TABS = [
  { id: "ALL", label: "All" },
  { id: "AWAITING_ACK", label: "Awaiting Ack" },
  { id: "ACKNOWLEDGED", label: "Acknowledged" },
  { id: "UNDER_REVIEW", label: "Under Review" },
  { id: "INFO_REQUESTED", label: "Info Requested" },
  { id: "COMPLETED", label: "Completed" },
  { id: "OUT_OF_SCOPE", label: "Out of Scope" },
] as const;

export default function StationInboxPage() {
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [tab, setTab] = useState<(typeof INBOX_TABS)[number]["id"]>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/stations?scope=mine", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setRoutes(data.routes ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const filtered = useMemo(() => {
    return routes.filter((r) => {
      if (tab === "AWAITING_ACK") {
        if (!["QUEUED", "SENT", "DELIVERED"].includes(r.recipient_status)) {
          return false;
        }
      } else if (tab === "ACKNOWLEDGED") {
        if (r.recipient_status !== "ACKNOWLEDGED") return false;
      } else if (tab === "UNDER_REVIEW") {
        if (!["UNDER_REVIEW", "ACCEPTED"].includes(r.recipient_status)) {
          return false;
        }
      } else if (tab === "INFO_REQUESTED") {
        if (r.recipient_status !== "INFORMATION_REQUESTED") return false;
      } else if (tab === "COMPLETED") {
        if (r.recipient_status !== "COMPLETED") return false;
      } else if (tab === "OUT_OF_SCOPE") {
        if (r.recipient_status !== "OUT_OF_SCOPE") return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          (r.incident?.incident_number || "").toLowerCase().includes(q) ||
          (r.incident?.title || "").toLowerCase().includes(q) ||
          (r.incident?.location_description || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [routes, tab, search]);

  const quickAck = async (routeId: string) => {
    setBusyId(routeId);
    await fetch(`/api/station/routes/${routeId}/acknowledge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "Station acknowledged receipt from inbox." }),
    });
    await load();
    setBusyId(null);
  };

  return (
    <AppShell title="Station Incident Inbox" onSearchSubmit={setSearch}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <div className="flex flex-wrap gap-1.5">
            {INBOX_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-[var(--tech-blue)] text-white"
                    : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inbox..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-[var(--border-color)] p-2"
              aria-label="Refresh inbox"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
            Loading station inbox...
          </p>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
            No routed incidents in this inbox view.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">
                      {r.incident?.incident_number || r.incident_id}
                    </span>
                    {r.incident && <CategoryBadge category={r.incident.category} />}
                    {r.incident && <SeverityBadge severity={r.incident.severity} />}
                    <RecipientStatusBadge status={r.recipient_status} />
                  </div>
                  <p className="mt-1 text-sm font-medium">{r.incident?.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {r.routing_reason} •{" "}
                    {r.incident?.location_description || "Location on file"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {["QUEUED", "SENT", "DELIVERED"].includes(r.recipient_status) && (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => quickAck(r.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--success-green)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{busyId === r.id ? "..." : "Acknowledge"}</span>
                    </button>
                  )}
                  <Link
                    href={`/station/incidents/${r.incident_id}`}
                    className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Review Incident
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
