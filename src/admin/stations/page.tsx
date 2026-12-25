"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, Plus, Power } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { STATION_TYPES, type ServiceStation, type StationType } from "@/types/shurokkha";

export default function AdminStationsPage() {
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [stationName, setStationName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [stationType, setStationType] = useState<StationType>("FIRE_SERVICE");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("23.75");
  const [lng, setLng] = useState("90.39");
  const [radiusKm, setRadiusKm] = useState("25");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [isDemo, setIsDemo] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/stations", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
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
    const res = await fetch("/api/admin/stations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        station_name: stationName,
        organization_name: orgName,
        station_type: stationType,
        address,
        latitude: Number(lat),
        longitude: Number(lng),
        coverage_area: { radius_km: Number(radiusKm), zones: [] },
        contact_information: { phone, email },
        is_demo: isDemo,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to register station");
      return;
    }
    setStationName("");
    setOrgName("");
    setAddress("");
    setShowForm(false);
    await load();
  };

  const verifyStation = async (id: string) => {
    await fetch(`/api/admin/stations/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verification_status: "VERIFIED", station_status: "ACTIVE" }),
    });
    await load();
  };

  const toggleStatus = async (st: ServiceStation) => {
    const next = st.station_status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    await fetch(`/api/admin/stations/${st.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ station_status: next }),
    });
    await load();
  };

  const toggleFaultSim = async (st: ServiceStation) => {
    const cur = Boolean(st.contact_information?.simulate_delivery_failure);
    await fetch(`/api/admin/stations/${st.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contact_information: { simulate_delivery_failure: !cur },
      }),
    });
    await load();
  };

  return (
    <AppShell title="Service Station Directory">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-secondary)]">
            Only verified, active service stations can receive operationally routed incidents.
          </p>
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Register Station
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4"
          >
            <h2 className="text-base font-bold">Register Emergency Service Station</h2>
            {error && <p className="text-xs text-[var(--emergency-red)]">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                placeholder="Station Name"
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Organization Name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <select
                value={stationType}
                onChange={(e) => setStationType(e.target.value as StationType)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                {STATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs sm:col-span-3"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Latitude"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                step="any"
                placeholder="Longitude"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                required
                type="number"
                placeholder="Coverage Radius (km)"
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                placeholder="Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <input
                placeholder="Official Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                />
                <span>Mark as Demo Station</span>
              </label>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[var(--success-green)] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Station (Pending Verification)
            </button>
          </form>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {loading ? (
            <p className="text-xs text-[var(--text-secondary)]">Loading stations...</p>
          ) : (
            stations.map((st) => (
              <div
                key={st.id}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Building2 className="mt-0.5 h-5 w-5 text-[var(--tech-blue)]" />
                    <div>
                      <h3 className="text-sm font-bold">{st.station_name}</h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {st.organization_name} • {st.station_type}
                      </p>
                    </div>
                  </div>
                  <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-bold">
                    {st.verification_status} / {st.station_status}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-secondary)]">
                  {st.address} ({st.latitude}, {st.longitude}) • Coverage:{" "}
                  {st.coverage_area?.radius_km ?? 25} km
                </p>

                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  {st.verification_status !== "VERIFIED" && (
                    <button
                      type="button"
                      onClick={() => verifyStation(st.id)}
                      className="inline-flex items-center gap-1 rounded bg-[var(--success-green)] px-2.5 py-1 font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Verify & Activate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleStatus(st)}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] px-2.5 py-1 font-semibold"
                  >
                    <Power className="h-3 w-3" />
                    {st.station_status === "ACTIVE" ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFaultSim(st)}
                    className={`rounded border px-2.5 py-1 font-semibold ${
                      st.contact_information?.simulate_delivery_failure
                        ? "border-[var(--emergency-red)] text-[var(--emergency-red)]"
                        : "border-[var(--border-color)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {st.contact_information?.simulate_delivery_failure
                      ? "Fault Sim: ON"
                      : "Fault Sim: OFF"}
                  </button>
                  <Link
                    href={`/admin/stations/${st.id}`}
                    className="ml-auto font-semibold text-[var(--tech-blue)] hover:underline"
                  >
                    Manage →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
