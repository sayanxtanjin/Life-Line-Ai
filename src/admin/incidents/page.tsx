"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  OverallStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type { Incident } from "@/types/shurokkha";

export default function AdminIncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [verification, setVerification] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams({ page: String(page), limit: "15" });
    if (search.trim()) sp.set("search", search.trim());
    if (category) sp.set("category", category);
    if (severity) sp.set("severity", severity);
    if (verification) sp.set("verification", verification);

    const res = await fetch(`/api/incidents?${sp.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setIncidents(data.incidents ?? []);
      setTotalPages(data.totalPages ?? 1);
    }
    setLoading(false);
  }, [page, search, category, severity, verification]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const exportCsv = () => {
    const rows = [
      ["Incident Number", "Title", "Category", "Severity", "Overall Status", "Verification", "Location", "Created At"],
      ...incidents.map((i) => [
        i.incident_number,
        `"${i.title.replace(/"/g, '""')}"`,
        i.category,
        i.severity,
        i.overall_status,
        i.verification_status,
        `"${(i.location_description || "").replace(/"/g, '""')}"`,
        i.created_at,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lifeline-ai-incidents.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell title="Incident Management" onSearchSubmit={setSearch}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, title, location..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
            />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
            >
              <option value="">All Categories</option>
              <option value="FIRE">Fire</option>
              <option value="ROAD_ACCIDENT">Road Accident</option>
              <option value="MEDICAL">Medical</option>
              <option value="FLOOD">Flood</option>
              <option value="NATURAL_DISASTER">Natural Disaster</option>
              <option value="INFRASTRUCTURE">Infrastructure</option>
              <option value="OTHER">Other</option>
            </select>
            <select
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
            >
              <option value="">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
            <select
              value={verification}
              onChange={(e) => {
                setVerification(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
            >
              <option value="">All Verifications</option>
              <option value="PENDING">Pending</option>
              <option value="VERIFIED">Verified</option>
              <option value="NEEDS_INFORMATION">Needs Info</option>
              <option value="DUPLICATE">Duplicate</option>
            </select>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-[var(--tech-blue)]" /> Export CSV
          </button>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 overflow-x-auto">
          {loading ? (
            <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
              Loading incidents...
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2 pr-3">Incident ID</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Severity</th>
                  <th className="py-2 pr-3">Verification</th>
                  <th className="py-2 pr-3">Overall Status</th>
                  <th className="py-2 pr-3">Recipients</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {incidents.map((inc) => (
                  <tr key={inc.id}>
                    <td className="py-3 pr-3 font-bold">
                      {inc.incident_number}
                      <div className="max-w-[220px] truncate text-[11px] font-normal text-[var(--text-secondary)]">
                        {inc.title}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <CategoryBadge category={inc.category} />
                    </td>
                    <td className="py-3 pr-3">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="py-3 pr-3 font-semibold">
                      {inc.verification_status}
                    </td>
                    <td className="py-3 pr-3">
                      <OverallStatusBadge status={inc.overall_status} />
                    </td>
                    <td className="py-3 pr-3">{(inc.routes ?? []).length}</td>
                    <td className="py-3">
                      <Link
                        href={`/admin/incidents/${inc.id}`}
                        className="font-semibold text-[var(--tech-blue)] hover:underline"
                      >
                        Manage →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between text-xs">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
