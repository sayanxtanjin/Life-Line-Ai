"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import type { IncidentAssignment, Profile } from "@/types/shurokkha";

export default function AdminRespondersPage() {
  const [responders, setResponders] = useState<Profile[]>([]);
  const [assignments, setAssignments] = useState<IncidentAssignment[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/users?role=responder", { cache: "no-store" }),
      fetch("/api/responder/assignments", { cache: "no-store" }),
    ]).then(async ([uRes, aRes]) => {
      if (uRes.ok) {
        const ud = await uRes.json();
        setResponders(ud.users ?? []);
      }
      if (aRes.ok) {
        const ad = await aRes.json();
        setAssignments(ad.assignments ?? []);
      }
    });
  }, []);

  return (
    <AppShell title="Field Responders">
      <div className="grid gap-4 md:grid-cols-2">
        {responders.map((r) => {
          const count = assignments.filter(
            (a) => a.responder_id === r.id && a.assignment_status !== "COMPLETED"
          ).length;
          return (
            <div
              key={r.id}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">{r.full_name}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {r.email} • {r.phone || "No phone"}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--tech-blue)]/15 px-3 py-1 text-xs font-bold text-[var(--tech-blue)]">
                  {count} Active Task{count === 1 ? "" : "s"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
