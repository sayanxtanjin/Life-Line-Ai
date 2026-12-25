import { NextRequest, NextResponse } from "next/server";
import { verifySosTrackingToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db/repository";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const token = req.nextUrl.searchParams.get("token") || "";

  if (!verifySosTrackingToken(token, id)) {
    return NextResponse.json(
      { error: "Invalid or missing SOS tracking token" },
      { status: 403 }
    );
  }

  const incident = await db.getIncidentById(id);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  const [routes, stations] = await Promise.all([
    db.listRoutes({ incidentId: incident.id }),
    db.listStations(),
  ]);
  const stMap = new Map(stations.map((s) => [s.id, s]));

  return NextResponse.json({
    incident: {
      id: incident.id,
      incident_number: incident.incident_number,
      category: incident.category,
      severity: incident.severity,
      overall_status: incident.overall_status,
      ai_analysis_status: incident.ai_analysis_status,
      location_description: incident.location_description,
      created_at: incident.created_at,
    },
    routes: routes.map((r) => ({
      id: r.id,
      station_id: r.station_id,
      recipient_status: r.recipient_status,
      routing_reason: r.routing_reason,
      station: stMap.get(r.station_id)
        ? {
            id: stMap.get(r.station_id)!.id,
            station_name: stMap.get(r.station_id)!.station_name,
            station_type: stMap.get(r.station_id)!.station_type,
          }
        : undefined,
    })),
  });
}
