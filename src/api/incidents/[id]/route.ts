import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { canViewIncident } from "@/lib/permissions/rbac";
import { notifyStationMembers } from "@/lib/notifications/service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const incident = await db.getIncidentById(id);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  const [routes, assignments] = await Promise.all([
    db.listRoutes({ incidentId: incident.id }),
    db.listAssignments({ incidentId: incident.id }),
  ]);

  if (!canViewIncident(ctx, incident, routes, assignments)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [attachments, updates, stations, profiles, duplicates, auditLogs] =
    await Promise.all([
      db.listIncidentAttachments(incident.id),
      db.listIncidentUpdates(incident.id),
      db.listStations(),
      db.listProfiles(),
      ctx.user.role === "main_admin"
        ? db.listDuplicateCandidates(incident.id)
        : Promise.resolve([]),
      ctx.user.role === "main_admin"
        ? db.listAuditLogs(100)
        : Promise.resolve([]),
    ]);

  const stationMap = new Map(stations.map((s) => [s.id, s]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const routeIds = routes.map((r) => r.id);
  const allNotes = await db.listStationNotes(routeIds);

  // Station roles only see their own station's route & delivery events, whereas admin and citizen see recipient statuses
  const visibleRoutes =
    ctx.user.role === "station_admin" || ctx.user.role === "station_staff"
      ? routes.filter((r) => ctx.stationIds.includes(r.station_id))
      : routes;

  const enrichedRoutes = await Promise.all(
    visibleRoutes.map(async (r) => ({
      ...r,
      station: stationMap.get(r.station_id),
      delivery_events:
        ctx.user.role === "citizen" ? [] : await db.listDeliveryEvents(r.id),
      review_notes: allNotes
        .filter((n) => n.incident_station_route_id === r.id)
        .map((n) => ({
          ...n,
          author_name:
            n.author_name ||
            (n.author_id ? profileMap.get(n.author_id)?.full_name : undefined),
        })),
    }))
  );

  const reporter = incident.reporter_id
    ? profileMap.get(incident.reporter_id)
    : null;

  const allIncidents =
    duplicates.length > 0 ? await db.listIncidents() : [];
  const incMap = new Map(allIncidents.map((i) => [i.id, i]));

  return NextResponse.json({
    incident: {
      ...incident,
      reporter:
        incident.is_anonymous && ctx.user.role !== "main_admin"
          ? null
          : ctx.user.role === "citizen" || ctx.user.role === "main_admin" || ctx.user.role !== "responder"
          ? reporter
            ? {
                id: reporter.id,
                full_name: reporter.full_name,
                email: reporter.email,
                phone: reporter.phone,
              }
            : null
          : null,
      attachments: attachments.map((a) => ({
        ...a,
        url: `/api/uploads/${a.id}`,
      })),
    },
    routes: enrichedRoutes,
    updates: updates.map((u) => ({
      ...u,
      actor_name:
        u.actor_name ||
        (u.updated_by ? profileMap.get(u.updated_by)?.full_name : "System"),
    })),
    assignments:
      ctx.user.role === "main_admin"
        ? assignments.map((a) => ({
            ...a,
            responder: profileMap.get(a.responder_id) ?? null,
          }))
        : ctx.user.role === "responder"
          ? assignments.filter((a) => a.responder_id === ctx.user.id)
          : [],
    duplicates: duplicates.map((d) => ({
      ...d,
      candidate_incident: incMap.get(d.candidate_incident_id),
    })),
    auditLogs:
      ctx.user.role === "main_admin"
        ? auditLogs.filter(
            (l) => l.entity_id === incident.id || l.details?.incident_id === incident.id
          )
        : [],
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const incident = await db.getIncidentById(id);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    additional_information?: string;
    location_description?: string;
    cancellation_reason?: string;
  };

  if (ctx.user.role === "citizen") {
    if (incident.reporter_id !== ctx.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.cancellation_reason?.trim()) {
      const reason = body.cancellation_reason.trim();
      const updated = await db.updateIncident(incident.id, {
        cancellation_requested: true,
        cancellation_reason: reason,
      });
      await db.addIncidentUpdate({
        incident_id: incident.id,
        updated_by: ctx.user.id,
        previous_status: incident.overall_status,
        new_status: incident.overall_status,
        notes: `Citizen requested report cancellation (subject to admin review): ${reason}`,
      });
      const { notifyMainAdmins } = await import("@/lib/notifications/service");
      await notifyMainAdmins({
        incidentId: incident.id,
        title: `Cancellation requested: ${incident.incident_number}`,
        message: reason,
        type: "CANCELLATION_REQUEST",
      });
      return NextResponse.json({ incident: updated });
    }

    if (!body.additional_information?.trim()) {
      return NextResponse.json(
        { error: "Additional information text is required" },
        { status: 400 }
      );
    }
    const appendedDesc = `${incident.description}\n\n[Citizen Follow-up ${new Date().toISOString()}]: ${body.additional_information.trim()}`;
    const updated = await db.updateIncident(incident.id, {
      description: appendedDesc,
      location_description:
        body.location_description ?? incident.location_description,
    });
    await db.addIncidentUpdate({
      incident_id: incident.id,
      updated_by: ctx.user.id,
      previous_status: incident.overall_status,
      new_status: incident.overall_status,
      notes: `Citizen provided additional information: ${body.additional_information.trim()}`,
    });

    const routes = await db.listRoutes({ incidentId: incident.id });
    for (const r of routes) {
      if (r.recipient_status === "INFORMATION_REQUESTED") {
        await db.updateRoute(r.id, { recipient_status: "UNDER_REVIEW" });
        await notifyStationMembers({
          stationId: r.station_id,
          incidentId: incident.id,
          title: `Additional info received: ${incident.incident_number}`,
          message: body.additional_information.trim(),
          type: "INFO_RECEIVED",
        });
      }
    }

    return NextResponse.json({ incident: updated });
  }

  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await db.updateIncident(incident.id, {
    location_description:
      body.location_description ?? incident.location_description,
  });
  return NextResponse.json({ incident: updated });
}
