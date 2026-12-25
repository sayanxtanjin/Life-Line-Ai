"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { RefreshCw, Send } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  OverallStatusBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type {
  Incident,
  IncidentStationRoute,
  IncidentUpdate,
} from "@/types/shurokkha";

export default function CitizenIncidentTrackingPage() {
  const params = useParams<{ id: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [updates, setUpdates] = useState<IncidentUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [followUp, setFollowUp] = useState("");
  const [sendingFollowUp, setSendingFollowUp] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/incidents/${params.id}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load incident");
      } else {
        setIncident(data.incident);
        setRoutes(data.routes ?? []);
        setUpdates(data.updates ?? []);
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [load]);

  const submitFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUp.trim()) return;
    setSendingFollowUp(true);
    const res = await fetch(`/api/incidents/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ additional_information: followUp.trim() }),
    });
    if (res.ok) {
      setFollowUp("");
      await load();
    }
    setSendingFollowUp(false);
  };

  const requestCancellation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReason.trim() || cancelling) return;
    setCancelling(true);
    const res = await fetch(`/api/incidents/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cancellation_reason: cancelReason.trim() }),
    });
    if (res.ok) {
      setCancelReason("");
      await load();
    }
    setCancelling(false);
  };

  return (
    <AppShell title={incident?.incident_number || "Report Tracking"}>
      {loading ? (
        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
          Loading incident tracking...
        </p>
      ) : error || !incident ? (
        <div className="rounded-xl border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-6 text-sm text-[var(--emergency-red)]">
          {error || "Report not found"}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header & Combined Overall Progress */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold">
                    {incident.incident_number}
                  </span>
                  <CategoryBadge category={incident.category} />
                  <SeverityBadge severity={incident.severity} />
                </div>
                <h2 className="mt-2 text-base font-bold">{incident.title}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Submitted: {new Date(incident.created_at).toLocaleString()} •{" "}
                  {incident.location_description || "Location pending"}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Overall Progress
                </span>
                <OverallStatusBadge status={incident.overall_status} />
                <button
                  type="button"
                  onClick={load}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--tech-blue)] hover:underline"
                >
                  <RefreshCw className="h-3 w-3" /> Refresh
                </button>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 text-sm">
              <p className="whitespace-pre-wrap">{incident.description}</p>
            </div>

            {(incident.attachments ?? []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {(incident.attachments ?? []).map((att) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={att.id}
                    src={att.url}
                    alt={att.filename}
                    className="h-24 w-32 rounded-lg border border-[var(--border-color)] object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Independent Station Routing Progress */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-base font-bold">
              Multi-Station Routing Status ({routes.length} Recipient
              {routes.length === 1 ? "" : "s"})
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Each authorized station tracks acknowledgement and review independently.
            </p>

            {routes.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--warning-amber)]">
                Awaiting station routing assignment by Command Center.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {routes.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold">
                          {r.station?.station_name || "Service Station"}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {r.station?.station_type.replace(/_/g, " ")}
                        </p>
                      </div>
                      <RecipientStatusBadge status={r.recipient_status} />
                    </div>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                      {r.routing_reason}
                    </p>
                    {r.last_error && (
                      <p className="mt-2 text-xs text-[var(--emergency-red)]">
                        Delivery notice: {r.last_error}
                      </p>
                    )}
                    {(r.review_notes ?? []).length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-[var(--border-color)] pt-2">
                        {(r.review_notes ?? []).map((n) => (
                          <div key={n.id} className="text-xs">
                            <span className="font-semibold">
                              [{n.review_type.replace(/_/g, " ")}]:
                            </span>{" "}
                            <span>{n.note}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Preliminary AI Analysis */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">
                Preliminary AI Incident Intelligence
              </h3>
              <span className="rounded bg-[var(--tech-blue)]/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--tech-blue)]">
                {incident.ai_analysis_status}
                {incident.ai_is_demo_mock ? " (DEMO SIMULATION)" : ""}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Preliminary automated summary only — human verification is required.
            </p>

            {incident.ai_summary ? (
              <div className="mt-4 space-y-3 text-xs">
                <p className="font-medium text-sm">{incident.ai_summary}</p>
                {incident.reported_facts.length > 0 && (
                  <div>
                    <p className="font-bold">Reported Facts:</p>
                    <ul className="mt-1 list-disc pl-5 text-[var(--text-secondary)]">
                      {incident.reported_facts.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {incident.recommended_actions.length > 0 && (
                  <div>
                    <p className="font-bold">General Safety Guidance:</p>
                    <ul className="mt-1 list-disc pl-5 text-[var(--text-secondary)]">
                      {incident.recommended_actions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                {incident.ai_error || "AI summary not available."}
              </p>
            )}
          </div>

          {/* Provide Additional Information */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-sm font-bold">Provide Additional Information</h3>
            <form onSubmit={submitFollowUp} className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                placeholder="Add floor number, injured count, or landmark updates..."
                className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={sendingFollowUp || !followUp.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sendingFollowUp ? "Sending..." : "Send Update"}</span>
              </button>
            </form>
          </div>

          {/* Request Cancellation (Subject to Admin Review) */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-sm font-bold">
              Request Cancellation of Incorrect Report (Subject to Review)
            </h3>
            {incident.cancellation_requested ? (
              <p className="mt-2 rounded-lg border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-3 text-xs text-[var(--warning-amber)]">
                Cancellation requested: {incident.cancellation_reason}
              </p>
            ) : (
              <form
                onSubmit={requestCancellation}
                className="mt-3 flex flex-col gap-3 sm:flex-row"
              >
                <input
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason this report was submitted in error or resolved..."
                  className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={cancelling || !cancelReason.trim()}
                  className="rounded-lg border border-[var(--emergency-red)]/50 px-4 py-2 text-xs font-semibold text-[var(--emergency-red)] hover:bg-[var(--emergency-red)] hover:text-white disabled:opacity-50"
                >
                  {cancelling ? "Submitting..." : "Request Cancellation"}
                </button>
              </form>
            )}
          </div>

          {/* Timeline */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-base font-bold">Incident Timeline</h3>
            <div className="mt-4 space-y-3">
              {updates.map((u) => (
                <div
                  key={u.id}
                  className="border-l-2 border-[var(--tech-blue)] pl-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <span>{u.new_status.replace(/_/g, " ")}</span>
                    <span className="text-[var(--text-muted)]">•</span>
                    <span className="text-[var(--text-secondary)]">
                      {new Date(u.created_at).toLocaleString()}
                    </span>
                  </div>
                  {u.notes && (
                    <p className="mt-0.5 text-[var(--text-secondary)]">{u.notes}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
