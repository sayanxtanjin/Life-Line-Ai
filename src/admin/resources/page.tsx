"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Boxes, Plus, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import type {
  EmergencyResource,
  ResourceAllocation,
  ServiceStation,
} from "@/types/shurokkha";

export default function AdminResourcesPage() {
  const [resources, setResources] = useState<EmergencyResource[]>([]);
  const [allocations, setAllocations] = useState<ResourceAllocation[]>([]);
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] =
    useState<EmergencyResource["category"]>("VEHICLE");
  const [stationId, setStationId] = useState("");
  const [quantity, setQuantity] = useState(2);
  const [unit, setUnit] = useState("units");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/resources", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setResources(data.resources ?? []);
      setAllocations(data.allocations ?? []);
      setStations(data.stations ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        category,
        station_id: stationId || null,
        total_quantity: Number(quantity),
        unit,
        notes: notes || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to create resource");
    } else {
      setName("");
      setNotes("");
      await load();
    }
  };

  const handleReturn = async (allocationId: string) => {
    const res = await fetch("/api/admin/resources", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "return", allocation_id: allocationId }),
    });
    if (res.ok) await load();
  };

  return (
    <AppShell title="Resources & Equipment Inventory">
      <div className="space-y-6">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Boxes className="h-5 w-5 text-[var(--tech-blue)]" />
            <h2 className="text-base font-bold">Add Resource / Equipment</h2>
          </div>
          {error && (
            <p className="text-xs text-[var(--emergency-red)]">{error}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Equipment name (e.g. Trauma Ambulance)"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs lg:col-span-2"
            />
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as EmergencyResource["category"])
              }
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            >
              <option value="VEHICLE">Vehicle</option>
              <option value="MEDICAL">Medical</option>
              <option value="RESCUE_GEAR">Rescue Gear</option>
              <option value="COMMUNICATION">Communication</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            />
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Unit (kits, units)"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            >
              <option value="">Central Command Pool (Optional Station)</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.station_name}
                </option>
              ))}
            </select>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Equipment notes / readiness status..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Add Inventory Item</span>
          </button>
        </form>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <h3 className="text-base font-bold">
            Current Resource Inventory ({resources.length})
          </h3>
          {loading ? (
            <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
              Loading inventory...
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {resources.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm">{r.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        r.status === "AVAILABLE"
                          ? "bg-[var(--success-green)]/15 text-[var(--success-green)]"
                          : r.status === "LOW_STOCK"
                            ? "bg-[var(--warning-amber)]/15 text-[var(--warning-amber)]"
                            : "bg-[var(--emergency-red)]/15 text-[var(--emergency-red)]"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    Category: {r.category.replace(/_/g, " ")} • Available:{" "}
                    <strong>
                      {r.available_quantity} / {r.total_quantity} {r.unit}
                    </strong>
                  </p>
                  {r.notes && (
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      {r.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
          <h3 className="text-base font-bold">
            Incident Resource Allocations ({allocations.length})
          </h3>
          {allocations.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              No resources currently allocated to incidents. Allocate items from any Incident Detail page.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {allocations.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs"
                >
                  <div>
                    <span className="font-bold">
                      {a.resource?.name || a.resource_id}
                    </span>{" "}
                    — {a.quantity} {a.resource?.unit || "units"} • Incident:{" "}
                    <span className="font-mono">{a.incident_id.slice(0, 8)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--tech-blue)]">
                      {a.status}
                    </span>
                    {a.status === "ALLOCATED" && (
                      <button
                        type="button"
                        onClick={() => void handleReturn(a.id)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--success-green)]"
                      >
                        <RotateCcw className="h-3 w-3" /> Return Stock
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
