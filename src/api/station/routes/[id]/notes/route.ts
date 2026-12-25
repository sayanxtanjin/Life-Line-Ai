import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { canManageStationRoute } from "@/lib/permissions/rbac";
import { stationActionNoteSchema } from "@/lib/validation/schemas";
import { performStationRouteTransition } from "@/lib/routing/station-actions";
import { notifyUser } from "@/lib/notifications/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = stationActionNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid note payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const reviewType = parsed.data.review_type || "PROGRESS_NOTE";

  if (reviewType === "INFO_REQUEST") {
    const res = await performStationRouteTransition({
      ctx,
      routeId: id,
      nextRecipientStatus: "INFORMATION_REQUESTED",
      reviewType: "INFO_REQUEST",
      note: parsed.data.note,
      notificationTitlePrefix: "Additional information requested",
      notificationType: "INFO_REQUESTED",
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json({ route: res.route, incident: res.incident });
  }

  if (reviewType === "OUT_OF_SCOPE") {
    const res = await performStationRouteTransition({
      ctx,
      routeId: id,
      nextRecipientStatus: "OUT_OF_SCOPE",
      reviewType: "OUT_OF_SCOPE",
      note: parsed.data.note,
      notificationTitlePrefix: "Station marked out of scope",
      notificationType: "STATION_OUT_OF_SCOPE",
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status });
    }
    return NextResponse.json({ route: res.route, incident: res.incident });
  }

  // Standard progress note
  const route = await db.getRouteById(id);
  if (!route) {
    return NextResponse.json({ error: "Route not found" }, { status: 404 });
  }
  if (!canManageStationRoute(ctx, route)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const noteRecord = await db.createStationNote({
    incident_station_route_id: route.id,
    station_id: route.station_id,
    author_id: ctx.user.id,
    author_name: ctx.user.full_name,
    review_type: reviewType,
    note: parsed.data.note,
  });

  const incident = await db.getIncidentById(route.incident_id);
  const station = await db.getStationById(route.station_id);
  if (incident) {
    await db.addIncidentUpdate({
      incident_id: incident.id,
      updated_by: ctx.user.id,
      previous_status: incident.overall_status,
      new_status: incident.overall_status,
      notes: `${station?.station_name || "Station"} note: ${parsed.data.note}`,
    });
    if (incident.reporter_id) {
      await notifyUser({
        userId: incident.reporter_id,
        incidentId: incident.id,
        title: `Station update: ${station?.station_name || "Service Station"}`,
        message: parsed.data.note,
        type: "STATION_PROGRESS",
      });
    }
  }

  return NextResponse.json({ note: noteRecord, route });
}
