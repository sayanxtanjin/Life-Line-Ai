"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import type { AuditLog } from "@/types/shurokkha";

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    fetch("/api/admin/audit-logs", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((d) => setLogs(d.logs ?? []));
  }, []);

  return (
    <AppShell title="Platform Audit Logs">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
            <tr>
              <th className="py-2 pr-3">Timestamp</th>
              <th className="py-2 pr-3">Actor</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2 pr-3">Entity</th>
              <th className="py-2">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 pr-3 whitespace-nowrap text-[var(--text-secondary)]">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="py-2.5 pr-3 font-semibold">
                  {l.actor_name || l.actor_id || "System"}
                </td>
                <td className="py-2.5 pr-3 font-bold text-[var(--tech-blue)]">
                  {l.action}
                </td>
                <td className="py-2.5 pr-3">
                  {l.entity_type} ({l.entity_id.slice(0, 8)})
                </td>
                <td className="py-2.5 max-w-xs truncate text-[var(--text-secondary)]">
                  {JSON.stringify(l.details)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
