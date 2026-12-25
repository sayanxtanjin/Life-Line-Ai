"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleBadge } from "@/components/ui/Badges";
import type { AppRole, Profile, ServiceStation } from "@/types/shurokkha";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const load = useCallback(async () => {
    const sp = new URLSearchParams();
    if (search.trim()) sp.set("search", search.trim());
    if (roleFilter) sp.set("role", roleFilter);
    const [uRes, sRes] = await Promise.all([
      fetch(`/api/admin/users?${sp.toString()}`, { cache: "no-store" }),
      fetch("/api/stations", { cache: "no-store" }),
    ]);
    if (uRes.ok) {
      const ud = await uRes.json();
      setUsers(ud.users ?? []);
    }
    if (sRes.ok) {
      const sd = await sRes.json();
      setStations(sd.stations ?? []);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const updateUser = async (
    userId: string,
    patch: {
      role?: AppRole;
      account_status?: "ACTIVE" | "INACTIVE";
      station_id?: string;
    }
  ) => {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, ...patch }),
    });
    await load();
  };

  return (
    <AppShell title="User Management" onSearchSubmit={setSearch}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
          >
            <option value="">All Roles</option>
            <option value="citizen">Citizen</option>
            <option value="main_admin">Main Admin</option>
            <option value="station_admin">Station Admin</option>
            <option value="station_staff">Station Staff</option>
            <option value="responder">Responder</option>
          </select>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Change Role</th>
                <th className="py-2 pr-3">Bind Station</th>
                <th className="py-2">Toggle Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-3 font-semibold">{u.full_name}</td>
                  <td className="py-3 pr-3 text-[var(--text-secondary)]">
                    {u.email}
                  </td>
                  <td className="py-3 pr-3">
                    <RoleBadge role={u.role} />
                  </td>
                  <td className="py-3 pr-3">{u.account_status}</td>
                  <td className="py-3 pr-3">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        updateUser(u.id, { role: e.target.value as AppRole })
                      }
                      className="rounded border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px]"
                    >
                      <option value="citizen">citizen</option>
                      <option value="station_staff">station_staff</option>
                      <option value="station_admin">station_admin</option>
                      <option value="responder">responder</option>
                      <option value="main_admin">main_admin</option>
                    </select>
                  </td>
                  <td className="py-3 pr-3">
                    {(u.role === "station_admin" || u.role === "station_staff") && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            updateUser(u.id, { station_id: e.target.value });
                          }
                        }}
                        className="rounded border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px]"
                      >
                        <option value="">Assign station...</option>
                        {stations.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.station_name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() =>
                        updateUser(u.id, {
                          account_status:
                            u.account_status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                        })
                      }
                      className="rounded border border-[var(--border-color)] px-2.5 py-1 text-[11px] font-semibold"
                    >
                      {u.account_status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
