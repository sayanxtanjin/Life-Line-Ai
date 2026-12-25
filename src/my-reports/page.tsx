"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import {
  CategoryBadge,
  OverallStatusBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import type { Incident } from "@/types/shurokkha";

export default function MyReportsPage() {
  const { dict } = useApp();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
    });
    if (search.trim()) params.set("search", search.trim());
    if (category) params.set("category", category);

    const res = await fetch(`/api/incidents?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setIncidents(data.incidents ?? []);
      setTotalPages(data.totalPages ?? 1);
    }
    setLoading(false);
  };

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, category]);

  return (
    <AppShell
      title={dict.nav.myReports}
      onSearchSubmit={(q) => {
        setSearch(q);
        setPage(1);
        load();
      }}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report ID or description..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
            />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
            >
              <option value="">{dict.citizen.allCategories}</option>
              <option value="FIRE">{dict.categories.FIRE}</option>
              <option value="ROAD_ACCIDENT">{dict.categories.ROAD_ACCIDENT}</option>
              <option value="MEDICAL">{dict.categories.MEDICAL}</option>
              <option value="FLOOD">{dict.categories.FLOOD}</option>
              <option value="NATURAL_DISASTER">{dict.categories.NATURAL_DISASTER}</option>
              <option value="INFRASTRUCTURE">{dict.categories.INFRASTRUCTURE}</option>
              <option value="PUBLIC_SAFETY">{dict.categories.PUBLIC_SAFETY}</option>
              <option value="RESCUE">{dict.categories.RESCUE}</option>
              <option value="ENVIRONMENTAL">{dict.categories.ENVIRONMENTAL}</option>
              <option value="OTHER">{dict.categories.OTHER}</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setPage(1);
                load();
              }}
              className="rounded-lg bg-[var(--tech-blue)] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              {dict.citizen.applyBtn}
            </button>
          </div>
          <Link
            href="/report"
            className="rounded-lg bg-[var(--emergency-red)] px-4 py-2 text-xs font-bold text-white"
          >
            + {dict.nav.reportEmergency}
          </Link>
        </div>

        <div className="space-y-3">
          {loading ? (
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
              Loading reports...
            </div>
          ) : incidents.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
              {dict.common.noData}
            </div>
          ) : (
            incidents.map((inc) => (
              <div
                key={inc.id}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">
                        {inc.incident_number}
                      </span>
                      <CategoryBadge category={inc.category} />
                      <SeverityBadge severity={inc.severity} />
                    </div>
                    <p className="mt-1 text-sm font-medium">{inc.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {inc.location_description || "No address"} •{" "}
                      {new Date(inc.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <OverallStatusBadge status={inc.overall_status} />
                    <Link
                      href={`/my-reports/${inc.id}`}
                      className="text-xs font-semibold text-[var(--tech-blue)] hover:underline"
                    >
                      {dict.citizen.trackProgress}
                    </Link>
                  </div>
                </div>

                {(inc.routes ?? []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-color)] pt-3">
                    {(inc.routes ?? []).map((r) => (
                      <div
                        key={r.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px]"
                      >
                        <span className="font-semibold">
                          {r.station?.station_name || "Station"}:
                        </span>
                        <RecipientStatusBadge status={r.recipient_status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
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
