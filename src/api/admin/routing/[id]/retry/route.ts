import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import {
  calculateCombinedIncidentStatus,
  deliverSingleRoute,
} from "@/lib/routing/engine";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const route = await db.getRouteById(id);
  if (!route) {
    return NextResponse.json({ error: "Route not found" }, { status: 404 });
  }

  const [station, incident] = await Promise.all([
    db.getStationById(route.station_id),
    db.getIncidentById(route.incident_id),
  ]);
  if (!station || !incident) {
    return NextResponse.json(
      { error: "Associated station or incident not found" },
      { status: 404 }
    );
  }

  const retried = await deliverSingleRoute(route, station, incident);
  const allRoutes = await db.listRoutes({ incidentId: incident.id });
  const overallStatus = calculateCombinedIncidentStatus(
    incident.overall_status,
    allRoutes
  );
  await db.updateIncident(incident.id, { overall_status: overallStatus });

  await db.addIncidentUpdate({
    incident_id: incident.id,
    updated_by: ctx.user.id,
    previous_status: incident.overall_status,
    new_status: overallStatus,
    notes: `Administrator retried delivery to ${station.station_name}: outcome ${retried.recipient_status}`,
  });

  await db.addAuditLog({
    actor_id: ctx.user.id,
    actor_name: ctx.user.full_name,
    action: "ROUTING_DELIVERY_RETRIED",
    entity_type: "incident_station_route",
    entity_id: route.id,
    details: {
      station_id: station.id,
      outcome: retried.recipient_status,
      last_error: retried.last_error,
    },
  });

  return NextResponse.json({
    route: retried,
    overallStatus,
    events: await db.listDeliveryEvents(route.id),
  });
}
