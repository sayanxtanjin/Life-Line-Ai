"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, HelpCircle, Play, Send, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  OverallStatusBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type { Incident, IncidentStationRoute } from "@/types/shurokkha";

export default function StationIncidentDetailPage() {
  const params = useParams<{ id: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [route, setRoute] = useState<IncidentStationRoute | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/incidents/${params.id}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Forbidden or incident not found");
    } else {
      setIncident(data.incident);
      setRoute((data.routes ?? [])[0] ?? null);
      setError(null);
    }
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const callAction = async (
    endpoint: "acknowledge" | "review" | "notes" | "complete",
    payload: Record<string, unknown>
  ) => {
    if (!route) return;
    setBusy(true);
    const res = await fetch(`/api/station/routes/${route.id}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setNoteText("");
      await load();
    } else {
      const data = await res.json();
      setError(data.error || "Action failed");
    }
    setBusy(false);
  };

  return (
    <AppShell title={incident?.incident_number || "Station Incident Review"}>
      {loading ? (
        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
          Loading station review workspace...
        </p>
      ) : error || !incident || !route ? (
        <div className="rounded-xl border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-6 text-sm text-[var(--emergency-red)]">
          {error || "Incident is not routed to your station."}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold">
                    {incident.incident_number}
                  </span>
                  <CategoryBadge category={incident.category} />
                  <SeverityBadge severity={incident.severity} />
                  <RecipientStatusBadge status={route.recipient_status} />
                </div>
                <h2 className="mt-2 text-base font-bold">{incident.title}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Station: <strong>{route.station?.station_name}</strong> •{" "}
                  {route.routing_reason}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-[11px] text-[var(--text-muted)]">
                  Combined Incident Status
                </span>
                <OverallStatusBadge status={incident.overall_status} />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 text-sm">
              <p className="whitespace-pre-wrap">{incident.description}</p>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Location: {incident.location_description || "Not specified"}{" "}
                {incident.latitude !== null && incident.longitude !== null
                  ? `(${incident.latitude}, ${incident.longitude})`
                  : "(Coordinates unavailable)"}
              </p>
            </div>

            {(incident.attachments ?? []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {(incident.attachments ?? []).map((att) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={att.id}
                    src={att.url}
                    alt={att.filename}
                    className="h-28 w-36 rounded-lg border border-[var(--border-color)] object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Preliminary AI Context */}
          {incident.ai_summary && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
              <h3 className="text-sm font-bold">
                Preliminary AI Analysis (Requires Station Verification)
              </h3>
              <p className="mt-2 text-xs">{incident.ai_summary}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <p className="font-bold">Reported Facts</p>
                  <ul className="mt-1 list-disc pl-4 text-[var(--text-secondary)]">
                    {incident.reported_facts.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-bold">Possible Risks</p>
                  <ul className="mt-1 list-disc pl-4 text-[var(--text-secondary)]">
                    {incident.reported_risks.map((rk, i) => (
                      <li key={i}>{rk}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Independent Station Actions */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
            <h3 className="text-base font-bold">
              Independent Station Review Actions
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Updates recorded here apply only to {route.station?.station_name} and never overwrite other recipient stations.
            </p>

            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Enter acknowledgement note, medical/fire assessment, information request, or completion summary..."
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs"
            />

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  callAction("acknowledge", {
                    note:
                      noteText.trim() ||
                      "Station acknowledged receipt of incident report.",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledge
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  callAction("review", {
                    status: "UNDER_REVIEW",
                    note:
                      noteText.trim() ||
                      "Station started domain-specific incident review.",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" /> Start Review
              </button>

              <button
                type="button"
                disabled={busy || !noteText.trim()}
                onClick={() =>
                  callAction("notes", {
                    review_type: "PROGRESS_NOTE",
                    note: noteText.trim(),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Add Note
              </button>

              <button
                type="button"
                disabled={busy || !noteText.trim()}
                onClick={() =>
                  callAction("notes", {
                    review_type: "INFO_REQUEST",
                    note: noteText.trim(),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--warning-amber)]/50 bg-[var(--warning-amber)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--warning-amber)] disabled:opacity-50"
              >
                <HelpCircle className="h-3.5 w-3.5" /> Request Information
              </button>

              <button
                type="button"
                disabled={busy || !noteText.trim()}
                onClick={() =>
                  callAction("notes", {
                    review_type: "OUT_OF_SCOPE",
                    note: noteText.trim(),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--emergency-red)] disabled:opacity-50"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Mark Out of Scope
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  callAction("complete", {
                    note:
                      noteText.trim() ||
                      "Station completed its review for this incident.",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success-green)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete Station Review
              </button>
            </div>
          </div>

          {/* Station Review Notes History */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-sm font-bold">Station Review History</h3>
            {(route.review_notes ?? []).length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                No station notes recorded yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {(route.review_notes ?? []).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>
                        {n.review_type.replace(/_/g, " ")} •{" "}
                        {n.author_name || "Station Staff"}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {new Date(n.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">{n.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
