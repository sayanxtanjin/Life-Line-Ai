"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  GitFork,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  CategoryBadge,
  OverallStatusBadge,
  RecipientStatusBadge,
  SeverityBadge,
} from "@/components/ui/Badges";
import {
  INCIDENT_CATEGORIES,
  type AuditLog,
  type DuplicateCandidate,
  type EmergencyResource,
  type Incident,
  type IncidentAssignment,
  type IncidentCategory,
  type IncidentStationRoute,
  type IncidentUpdate,
  type OverallIncidentStatus,
  type Profile,
  type ResourceAllocation,
  type ServiceStation,
  type SeverityLevel,
  type VerificationStatus,
} from "@/types/shurokkha";
import { IncidentMessagesPanel } from "@/components/incidents/IncidentMessagesPanel";

export default function AdminIncidentDetailPage() {
  const params = useParams<{ id: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [routes, setRoutes] = useState<IncidentStationRoute[]>([]);
  const [updates, setUpdates] = useState<IncidentUpdate[]>([]);
  const [assignments, setAssignments] = useState<IncidentAssignment[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [stations, setStations] = useState<ServiceStation[]>([]);
  const [responders, setResponders] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Admin verification form state
  const [cat, setCat] = useState<IncidentCategory>("FIRE");
  const [sev, setSev] = useState<SeverityLevel>("UNKNOWN");
  const [verStatus, setVerStatus] = useState<VerificationStatus>("PENDING");
  const [overallStatus, setOverallStatus] =
    useState<OverallIncidentStatus>("SUBMITTED");
  const [adminNotes, setAdminNotes] = useState("");
  const [selectedStationIds, setSelectedStationIds] = useState<string[]>([]);
  const [routeReason, setRouteReason] = useState("");
  const [selectedResponderId, setSelectedResponderId] = useState("");
  const [responderInstr, setResponderInstr] = useState("");
  const [resources, setResources] = useState<EmergencyResource[]>([]);
  const [allocations, setAllocations] = useState<ResourceAllocation[]>([]);
  const [selectedResourceId, setSelectedResourceId] = useState("");
  const [allocQty, setAllocQty] = useState(1);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [incRes, stRes, usrRes, resRes] = await Promise.all([
      fetch(`/api/incidents/${params.id}`, { cache: "no-store" }),
      fetch("/api/stations", { cache: "no-store" }),
      fetch("/api/admin/users?role=responder", { cache: "no-store" }),
      fetch(`/api/admin/resources?incidentId=${params.id}`, { cache: "no-store" }),
    ]);
    if (resRes.ok) {
      const rData = await resRes.json();
      setResources(rData.resources ?? []);
      setAllocations(rData.allocations ?? []);
    }

    if (!incRes.ok) {
      const err = await incRes.json();
      setError(err.error || "Unable to load incident");
      setLoading(false);
      return;
    }

    const d = await incRes.json();
    setIncident(d.incident);
    setRoutes(d.routes ?? []);
    setUpdates(d.updates ?? []);
    setAssignments(d.assignments ?? []);
    setDuplicates(d.duplicates ?? []);
    setAuditLogs(d.auditLogs ?? []);

    setCat(d.incident.category);
    setSev(d.incident.severity);
    setVerStatus(d.incident.verification_status);
    setOverallStatus(d.incident.overall_status);

    if (stRes.ok) {
      const sd = await stRes.json();
      setStations(sd.stations ?? []);
    }
    if (usrRes.ok) {
      const ud = await usrRes.json();
      setResponders(ud.users ?? []);
    }
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const handleVerifySave = async (overrideOverall?: OverallIncidentStatus) => {
    setBusy(true);
    await fetch(`/api/incidents/${params.id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: cat,
        severity: sev,
        verification_status: verStatus,
        overall_status: overrideOverall || overallStatus,
        notes: adminNotes.trim() || undefined,
      }),
    });
    setAdminNotes("");
    await load();
    setBusy(false);
  };

  const handleRetryAi = async () => {
    setBusy(true);
    await fetch("/api/ai/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incident_id: params.id }),
    });
    await load();
    setBusy(false);
  };

  const handleManualRoute = async () => {
    if (selectedStationIds.length === 0) return;
    setBusy(true);
    await fetch(`/api/incidents/${params.id}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        station_ids: selectedStationIds,
        routing_reason: routeReason.trim() || "Manual administrator station routing",
      }),
    });
    setSelectedStationIds([]);
    setRouteReason("");
    await load();
    setBusy(false);
  };

  const handleRetryDelivery = async (routeId: string) => {
    setBusy(true);
    await fetch(`/api/admin/routing/${routeId}/retry`, { method: "POST" });
    await load();
    setBusy(false);
  };

  const handleAssignResponder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResponderId) return;
    setBusy(true);
    await fetch(`/api/incidents/${params.id}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        responder_id: selectedResponderId,
        instructions: responderInstr.trim() || undefined,
      }),
    });
    setResponderInstr("");
    await load();
    setBusy(false);
  };

  const handleDuplicateDecision = async (
    dupId: string,
    decision: "CONFIRMED_DUPLICATE" | "DISMISSED"
  ) => {
    setBusy(true);
    await fetch(`/api/admin/duplicates/${dupId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review_status: decision }),
    });
    await load();
    setBusy(false);
  };

  return (
    <AppShell title={incident?.incident_number || "Incident Verification"}>
      {loading ? (
        <p className="py-10 text-center text-xs text-[var(--text-secondary)]">
          Loading incident details...
        </p>
      ) : error || !incident ? (
        <div className="rounded-xl border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-6 text-sm text-[var(--emergency-red)]">
          {error || "Incident not found"}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Overview */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold">
                    {incident.incident_number}
                  </span>
                  <CategoryBadge category={incident.category} />
                  <SeverityBadge severity={incident.severity} />
                  <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold">
                    {incident.verification_status}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold">{incident.title}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Reporter: {incident.reporter?.full_name || "Unknown"} (
                  {incident.reporter?.email}) •{" "}
                  {incident.location_description || "No address"}
                </p>
              </div>
              <OverallStatusBadge status={incident.overall_status} />
            </div>

            <div className="mt-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 text-sm">
              <p className="whitespace-pre-wrap">{incident.description}</p>
            </div>

            {(incident.attachments ?? []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {(incident.attachments ?? []).map((att) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={att.id}
                    src={att.url}
                    alt={att.filename}
                    className="h-28 w-36 rounded-lg border border-[var(--border-color)] object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Human Verification Panel */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[var(--tech-blue)]" />
                <h3 className="text-base font-bold">
                  Human Verification & Resolution
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Category</label>
                  <select
                    value={cat}
                    onChange={(e) => setCat(e.target.value as IncidentCategory)}
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
                  >
                    {INCIDENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Severity</label>
                  <select
                    value={sev}
                    onChange={(e) => setSev(e.target.value as SeverityLevel)}
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                    <option value="UNKNOWN">UNKNOWN</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Verification Status
                  </label>
                  <select
                    value={verStatus}
                    onChange={(e) =>
                      setVerStatus(e.target.value as VerificationStatus)
                    }
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="VERIFIED">VERIFIED</option>
                    <option value="NEEDS_INFORMATION">NEEDS_INFORMATION</option>
                    <option value="DUPLICATE">DUPLICATE</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Overall Status
                  </label>
                  <select
                    value={overallStatus}
                    onChange={(e) =>
                      setOverallStatus(e.target.value as OverallIncidentStatus)
                    }
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
                  >
                    <option value="SUBMITTED">SUBMITTED</option>
                    <option value="AI_ANALYZED">AI_ANALYZED</option>
                    <option value="PENDING_MANUAL_ROUTING">PENDING_MANUAL_ROUTING</option>
                    <option value="ROUTED">ROUTED</option>
                    <option value="AWAITING_MULTI_STATION_REVIEW">AWAITING_MULTI_STATION_REVIEW</option>
                    <option value="MULTI_STATION_REVIEW_STARTED">MULTI_STATION_REVIEW_STARTED</option>
                    <option value="PARTIAL_STATION_REVIEW_COMPLETED">PARTIAL_STATION_REVIEW_COMPLETED</option>
                    <option value="REQUIRED_STATION_REVIEWS_COMPLETED">REQUIRED_STATION_REVIEWS_COMPLETED</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>

              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Administrative verification or resolution note..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleVerifySave()}
                  className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Save Verification
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleVerifySave("RESOLVED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--success-green)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Record Final Resolution
                </button>
              </div>
            </div>

            {/* Preliminary AI Analysis */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  AI Preliminary Intelligence ({incident.ai_analysis_status})
                </h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRetryAi}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-2.5 py-1 text-xs font-semibold"
                >
                  <RefreshCw className="h-3 w-3" /> Retry AI
                </button>
              </div>
              {incident.ai_error && (
                <p className="rounded-lg border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-2.5 text-xs text-[var(--warning-amber)]">
                  {incident.ai_error}
                </p>
              )}
              {incident.ai_summary && (
                <div className="space-y-2 text-xs">
                  <p className="font-medium">{incident.ai_summary}</p>
                  <p className="text-[var(--text-secondary)]">
                    AI Suggested: {incident.ai_suggested_category} /{" "}
                    {incident.ai_suggested_severity}
                    {incident.ai_is_demo_mock ? " (Demo Simulation)" : ""}
                  </p>
                  {incident.reported_facts.length > 0 && (
                    <div>
                      <p className="font-bold">Extracted Facts:</p>
                      <ul className="list-disc pl-4 text-[var(--text-secondary)]">
                        {incident.reported_facts.map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {incident.reported_risks.length > 0 && (
                    <div>
                      <p className="font-bold">Reported Risks:</p>
                      <ul className="list-disc pl-4 text-[var(--text-secondary)]">
                        {incident.reported_risks.map((rk, idx) => (
                          <li key={idx}>{rk}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Multi-Station Recipient Routes & Manual Routing */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <GitFork className="h-5 w-5 text-[var(--tech-blue)]" />
              <h3 className="text-base font-bold">
                Station Recipients ({routes.length})
              </h3>
            </div>

            {routes.length > 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                {routes.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">
                        {r.station?.station_name}
                      </span>
                      <RecipientStatusBadge status={r.recipient_status} />
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {r.routing_reason}
                    </p>
                    {r.last_error && (
                      <div className="flex items-center justify-between gap-2 rounded bg-[var(--emergency-red)]/10 p-2 text-xs text-[var(--emergency-red)]">
                        <span>{r.last_error}</span>
                        <button
                          type="button"
                          onClick={() => handleRetryDelivery(r.id)}
                          className="shrink-0 rounded bg-[var(--emergency-red)] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Retry Delivery
                        </button>
                      </div>
                    )}
                    {(r.review_notes ?? []).length > 0 && (
                      <div className="border-t border-[var(--border-color)] pt-2 text-xs space-y-1">
                        {(r.review_notes ?? []).map((n) => (
                          <div key={n.id}>
                            <span className="font-semibold">
                              [{n.review_type}]:
                            </span>{" "}
                            {n.note}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-[var(--border-color)] pt-4">
              <p className="text-xs font-bold">
                Manual Multi-Station Routing / Add Recipient Station
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {stations
                  .filter((s) => s.verification_status === "VERIFIED")
                  .map((st) => {
                    const checked = selectedStationIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${
                          checked
                            ? "border-[var(--tech-blue)] bg-[var(--tech-blue)]/10 font-semibold"
                            : "border-[var(--border-color)] bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStationIds((prev) => [...prev, st.id]);
                            } else {
                              setSelectedStationIds((prev) =>
                                prev.filter((id) => id !== st.id)
                              );
                            }
                          }}
                        />
                        <span>{st.station_name}</span>
                      </label>
                    );
                  })}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  value={routeReason}
                  onChange={(e) => setRouteReason(e.target.value)}
                  placeholder="Reason for manual routing..."
                  className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy || selectedStationIds.length === 0}
                  onClick={handleManualRoute}
                  className="rounded-lg bg-[var(--tech-blue)] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Route to Selected Station(s)
                </button>
              </div>
            </div>
          </div>

          {/* Responder Assignment & Duplicate Detection */}
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleAssignResponder}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3"
            >
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[var(--tech-blue)]" />
                <h3 className="text-base font-bold">Assign Field Responder</h3>
              </div>
              <select
                value={selectedResponderId}
                onChange={(e) => setSelectedResponderId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              >
                <option value="">Select authorized responder...</option>
                {responders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.full_name} ({r.email})
                  </option>
                ))}
              </select>
              <input
                value={responderInstr}
                onChange={(e) => setResponderInstr(e.target.value)}
                placeholder="Instructions for responder..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy || !selectedResponderId}
                className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Assign Responder
              </button>

              {assignments.length > 0 && (
                <div className="border-t border-[var(--border-color)] pt-3 space-y-2 text-xs">
                  {assignments.map((a) => (
                    <div key={a.id} className="flex justify-between">
                      <span>{a.responder?.full_name || a.responder_id}</span>
                      <span className="font-semibold text-[var(--tech-blue)]">
                        {a.assignment_status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </form>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
              <h3 className="text-base font-bold">
                Potential Duplicate Candidates ({duplicates.length})
              </h3>
              {duplicates.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No duplicate candidates detected.
                </p>
              ) : (
                duplicates.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3 text-xs space-y-2"
                  >
                    <div className="flex justify-between font-bold">
                      <span>
                        {d.candidate_incident?.incident_number ||
                          d.candidate_incident_id}
                      </span>
                      <span>
                        Similarity: {Math.round(d.similarity_score * 100)}%
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {d.shared_characteristics.join(" • ")}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{d.review_status}</span>
                      {d.review_status === "PENDING" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleDuplicateDecision(d.id, "CONFIRMED_DUPLICATE")
                            }
                            className="rounded bg-[var(--warning-amber)] px-2.5 py-1 font-semibold text-black"
                          >
                            Confirm Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDuplicateDecision(d.id, "DISMISSED")
                            }
                            className="rounded border border-[var(--border-color)] px-2.5 py-1"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Resource Allocation & Coordination Messaging */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3">
              <h3 className="text-base font-bold">
                Resource & Equipment Allocation ({allocations.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                <select
                  value={selectedResourceId}
                  onChange={(e) => setSelectedResourceId(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                >
                  <option value="">Select equipment/resource...</option>
                  {resources
                    .filter((r) => r.available_quantity > 0)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.available_quantity} {r.unit} available)
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={allocQty}
                  onChange={(e) => setAllocQty(Number(e.target.value))}
                  className="w-20 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={busy || !selectedResourceId}
                  onClick={async () => {
                    setBusy(true);
                    await fetch("/api/admin/resources", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "allocate",
                        resource_id: selectedResourceId,
                        incident_id: incident.id,
                        quantity: allocQty,
                      }),
                    });
                    setSelectedResourceId("");
                    await load();
                    setBusy(false);
                  }}
                  className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Allocate
                </button>
              </div>
              {allocations.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border-color)] pt-2 text-xs">
                  {allocations.map((a) => (
                    <div key={a.id} className="flex justify-between">
                      <span>
                        {a.resource?.name || a.resource_id} ({a.quantity})
                      </span>
                      <span className="font-semibold text-[var(--tech-blue)]">
                        {a.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <IncidentMessagesPanel incidentId={incident.id} />
          </div>

          {/* Timeline & Audit */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
              <h3 className="text-sm font-bold">Incident Status Timeline</h3>
              <div className="mt-3 space-y-2.5">
                {updates.map((u) => (
                  <div
                    key={u.id}
                    className="border-l-2 border-[var(--tech-blue)] pl-3 text-xs"
                  >
                    <div className="font-semibold">
                      {u.new_status.replace(/_/g, " ")} •{" "}
                      <span className="text-[var(--text-muted)]">
                        {new Date(u.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">{u.notes}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
              <h3 className="text-sm font-bold">Audit Trail</h3>
              <div className="mt-3 space-y-2 text-xs">
                {auditLogs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2"
                  >
                    <span className="font-bold">{l.action}</span> by{" "}
                    <span>{l.actor_name || "System"}</span> •{" "}
                    <span className="text-[var(--text-muted)]">
                      {new Date(l.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
