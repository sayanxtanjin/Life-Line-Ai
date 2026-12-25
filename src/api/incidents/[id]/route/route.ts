import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { manualRouteSchema } from "@/lib/validation/schemas";
import { executeMultiStationRouting } from "@/lib/routing/engine";

export async function POST(
  req: NextRequest,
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
  const incident = await db.getIncidentById(id);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    let manualStationIds: string[] | undefined;
    let routingReason: string | undefined;

    if (Array.isArray(body.station_ids) && body.station_ids.length > 0) {
      const parsed = manualRouteSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid station selection" },
          { status: 400 }
        );
      }
      manualStationIds = parsed.data.station_ids;
      routingReason = parsed.data.routing_reason;
    }

    const result = await executeMultiStationRouting(incident.id, {
      manualStationIds,
      routingReason,
      actorId: ctx.user.id,
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: manualStationIds ? "INCIDENT_MANUAL_ROUTED" : "INCIDENT_AUTO_ROUTED",
      entity_type: "incident",
      entity_id: incident.id,
      details: {
        station_ids: manualStationIds ?? "auto",
        routes_count: result.routes.length,
        overall_status: result.overallStatus,
      },
    });

    const stations = await db.listStations();
    const stMap = new Map(stations.map((s) => [s.id, s]));

    return NextResponse.json({
      routes: result.routes.map((r) => ({
        ...r,
        station: stMap.get(r.station_id),
      })),
      overallStatus: result.overallStatus,
      manualQueueReason: result.manualQueueReason,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Routing failed" },
      { status: 500 }
    );
  }
}
