"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import type { IncidentAssignment } from "@/types/shurokkha";

export default function AdminAssignmentsPage() {
  const [assignments, setAssignments] = useState<IncidentAssignment[]>([]);

  useEffect(() => {
    fetch("/api/responder/assignments", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { assignments: [] }))
      .then((d) => setAssignments(d.assignments ?? []));
  }, []);

  return (
    <AppShell title="Responder Assignments">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
            <tr>
              <th className="py-2 pr-3">Incident</th>
              <th className="py-2 pr-3">Responder</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Assigned At</th>
              <th className="py-2">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {assignments.map((a) => (
              <tr key={a.id}>
                <td className="py-3 pr-3 font-bold">
                  {a.incident?.incident_number || a.incident_id}
                </td>
                <td className="py-3 pr-3">
                  {a.responder?.full_name || a.responder_id}
                </td>
                <td className="py-3 pr-3 font-semibold text-[var(--tech-blue)]">
                  {a.assignment_status}
                </td>
                <td className="py-3 pr-3">
                  {new Date(a.assigned_at).toLocaleString()}
                </td>
                <td className="py-3">
                  <Link
                    href={`/admin/incidents/${a.incident_id}`}
                    className="font-semibold text-[var(--tech-blue)] hover:underline"
                  >
                    Open Incident →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
