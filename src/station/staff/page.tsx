"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import type { StationMember } from "@/types/shurokkha";

export default function StationStaffPage() {
  const { user, stationIds } = useApp();
  const [members, setMembers] = useState<StationMember[]>([]);
  const [stationId, setStationId] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [stationRole, setStationRole] = useState<"station_staff" | "station_admin">(
    "station_staff"
  );
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/station/staff", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members ?? []);
      setStationId(data.stationId || stationIds[0] || "");
    }
  }, [stationIds]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/station/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        station_id: stationId,
        full_name: fullName,
        email,
        password: password || undefined,
        station_role: stationRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to add staff");
    } else {
      setFullName("");
      setEmail("");
      setPassword("");
      await load();
    }
  };

  const handleRemove = async (userId: string) => {
    const res = await fetch(
      `/api/station/staff?station_id=${encodeURIComponent(stationId)}&user_id=${encodeURIComponent(userId)}`,
      { method: "DELETE" }
    );
    if (res.ok) await load();
  };

  return (
    <AppShell title="Station Staff Management">
      <div className="space-y-6">
        {user?.role === "station_admin" && (
          <form
            onSubmit={handleAdd}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-4"
          >
            <h2 className="text-base font-bold">Add Station Member</h2>
            {error && (
              <p className="text-xs text-[var(--emergency-red)]">{error}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                type="password"
                placeholder="Initial password (optional)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <select
                value={stationRole}
                onChange={(e) =>
                  setStationRole(
                    e.target.value as "station_staff" | "station_admin"
                  )
                }
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <option value="station_staff">Station Staff</option>
                <option value="station_admin">Station Admin</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add Staff Member
            </button>
          </form>
        )}

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <h3 className="mb-3 text-base font-bold">
            Active Station Personnel ({members.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Station Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-semibold">
                      {m.profile?.full_name || m.user_id}
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--text-secondary)]">
                      {m.profile?.email}
                    </td>
                    <td className="py-2.5 pr-3">{m.station_role}</td>
                    <td className="py-2.5 pr-3">{m.account_status}</td>
                    <td className="py-2.5">
                      {user?.role === "station_admin" && m.user_id !== user.id && (
                        <button
                          type="button"
                          onClick={() => handleRemove(m.user_id)}
                          className="inline-flex items-center gap-1 text-[var(--emergency-red)] hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
