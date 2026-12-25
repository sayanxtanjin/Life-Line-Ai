"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Clock, Radio } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import { CategoryBadge, SeverityBadge } from "@/components/ui/Badges";
import type { IncidentAssignment, ResponderAvailability } from "@/types/shurokkha";

export default function ResponderDashboardPage() {
  const { user, dict, refreshAuth } = useApp();
  const [assignments, setAssignments] = useState<IncidentAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingAvail, setUpdatingAvail] = useState(false);

  const changeAvailability = async (status: ResponderAvailability) => {
    setUpdatingAvail(true);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availability_status: status }),
    });
    await refreshAuth();
    setUpdatingAvail(false);
  };

  useEffect(() => {
    fetch("/api/responder/assignments", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { assignments: [] }))
      .then((d) => setAssignments(d.assignments ?? []))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    return {
      total: assignments.length,
      pending: assignments.filter((a) => a.assignment_status === "ASSIGNED").length,
      active: assignments.filter((a) =>
        ["ACKNOWLEDGED", "IN_PROGRESS"].includes(a.assignment_status)
      ).length,
      completed: assignments.filter((a) => a.assignment_status === "COMPLETED").length,
    };
  }, [assignments]);

  return (
    <AppShell title={dict.nav.dashboard}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--tech-blue)]">
              {dict.responder.roleLabel}
            </p>
            <h2 className="mt-1 text-xl font-bold">{user?.full_name}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.responder.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              Availability:
            </span>
            <select
              value={user?.availability_status || "AVAILABLE"}
              disabled={updatingAvail}
              onChange={(e) =>
                void changeAvailability(e.target.value as ResponderAvailability)
              }
              aria-label="Responder availability status"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold"
            >
              <option value="AVAILABLE">AVAILABLE</option>
              <option value="ON_DUTY">ON DUTY</option>
              <option value="BUSY">BUSY</option>
              <option value="OFFLINE">OFFLINE</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: dict.responder.totalAssignments, value: stats.total, Icon: ClipboardList },
            { label: dict.responder.awaitingAck, value: stats.pending, Icon: Clock },
            { label: dict.responder.activeTasks, value: stats.active, Icon: Radio },
            { label: dict.responder.completedTasks, value: stats.completed, Icon: CheckCircle2 },
          ].map(({ label, value, Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>{label}</span>
                <Icon className="h-4 w-4 text-[var(--tech-blue)]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold">{value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold">{dict.responder.myAssigned}</h3>
            <Link
              href="/responder/assignments"
              className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
            >
              {dict.responder.viewAll}
            </Link>
          </div>
          {loading ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              Loading assignments...
            </p>
          ) : assignments.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              No active assignments.
            </p>
          ) : (
            <div className="space-y-3">
              {assignments.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">
                        {a.incident?.incident_number || a.incident_id}
                      </span>
                      {a.incident && <CategoryBadge category={a.incident.category} />}
                      {a.incident && <SeverityBadge severity={a.incident.severity} />}
                      <span className="rounded bg-[var(--tech-blue)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--tech-blue)]">
                        {a.assignment_status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium">{a.incident?.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {a.instructions || "No special instructions"}
                    </p>
                  </div>
                  <Link
                    href={`/responder/assignments/${a.id}`}
                    className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {dict.responder.openAssignment}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
