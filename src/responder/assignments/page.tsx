"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { CategoryBadge, SeverityBadge } from "@/components/ui/Badges";
import type { IncidentAssignment } from "@/types/shurokkha";

export default function ResponderAssignmentsPage() {
  const [assignments, setAssignments] = useState<IncidentAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/responder/assignments", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { assignments: [] }))
      .then((d) => setAssignments(d.assignments ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="My Field Assignments">
      <div className="space-y-3">
        {loading ? (
          <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
            Loading assignments...
          </p>
        ) : assignments.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
            No assignments currently assigned to you.
          </div>
        ) : (
          assignments.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold">
                    {a.incident?.incident_number}
                  </span>
                  {a.incident && <CategoryBadge category={a.incident.category} />}
                  {a.incident && <SeverityBadge severity={a.incident.severity} />}
                  <span className="rounded bg-[var(--tech-blue)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--tech-blue)]">
                    {a.assignment_status}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium">{a.incident?.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Assigned: {new Date(a.assigned_at).toLocaleString()} •{" "}
                  {a.incident?.location_description || "Location on file"}
                </p>
              </div>
              <Link
                href={`/responder/assignments/${a.id}`}
                className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
              >
                Manage Progress
              </Link>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
