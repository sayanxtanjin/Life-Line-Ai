"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Send } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CategoryBadge, SeverityBadge } from "@/components/ui/Badges";
import { IncidentMessagesPanel } from "@/components/incidents/IncidentMessagesPanel";
import type { Incident, IncidentAssignment } from "@/types/shurokkha";

export default function ResponderAssignmentDetailPage() {
  const params = useParams<{ id: string }>();
  const [assignment, setAssignment] = useState<IncidentAssignment | null>(null);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/responder/assignments/${params.id}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Assignment not accessible");
    } else {
      setAssignment(data.assignment);
      setIncident(data.incident);
      setError(null);
    }
  }, [params.id]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const updateStatus = async (
    nextStatus?: "ACKNOWLEDGED" | "IN_PROGRESS" | "COMPLETED"
  ) => {
    setBusy(true);
    const res = await fetch(`/api/responder/assignments/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignment_status: nextStatus,
        note: note.trim() || undefined,
      }),
    });
    if (res.ok) {
      setNote("");
      await load();
    } else {
      const data = await res.json();
      setError(data.error || "Update failed");
    }
    setBusy(false);
  };

  return (
    <AppShell title={incident?.incident_number || "Assignment Details"}>
      {error ? (
        <div className="rounded-xl border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-6 text-sm text-[var(--emergency-red)]">
          {error}
        </div>
      ) : !assignment || !incident ? (
        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
          Loading assignment...
        </p>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold">
                  {incident.incident_number}
                </span>
                <CategoryBadge category={incident.category} />
                <SeverityBadge severity={incident.severity} />
              </div>
              <span className="rounded-full bg-[var(--tech-blue)]/15 px-3 py-1 text-xs font-bold text-[var(--tech-blue)]">
                {assignment.assignment_status}
              </span>
            </div>

            <h2 className="mt-3 text-base font-bold">{incident.title}</h2>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              Location: {incident.location_description || "Not specified"}{" "}
              {incident.latitude !== null && incident.longitude !== null
                ? `(${incident.latitude}, ${incident.longitude})`
                : ""}
            </p>
            <div className="mt-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 text-xs">
              <p className="font-bold">Instructions:</p>
              <p className="mt-1 text-[var(--text-secondary)]">
                {assignment.instructions || "Follow standard coordination protocol."}
              </p>
              <p className="mt-3 font-bold">Incident Description:</p>
              <p className="mt-1 text-[var(--text-secondary)]">
                {incident.description}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
            <h3 className="text-base font-bold">Update Field Progress</h3>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add field verification or progress update..."
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs"
            />
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => updateStatus("ACKNOWLEDGED")}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Acknowledge Assignment
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => updateStatus("IN_PROGRESS")}
                className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-2 text-xs font-semibold text-white"
              >
                Mark In Progress
              </button>
              <button
                type="button"
                disabled={busy || !note.trim()}
                onClick={() => updateStatus(undefined)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Add Note Only
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => updateStatus("COMPLETED")}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--success-green)] px-4 py-2 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Submit Completion Update
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-sm font-bold">Progress History</h3>
            {(assignment.progress_notes ?? []).length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                No notes yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {assignment.progress_notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{n.author_name}</span>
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

          <IncidentMessagesPanel incidentId={incident.id} />
        </div>
      )}
    </AppShell>
  );
}
