import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [routes, incidents, stations] = await Promise.all([
    db.listRoutes(),
    db.listIncidents(),
    db.listStations(),
  ]);

  const incMap = new Map(incidents.map((i) => [i.id, i]));
  const stMap = new Map(stations.map((s) => [s.id, s]));

  const enriched = await Promise.all(
    routes.map(async (r) => ({
      ...r,
      incident: incMap.get(r.incident_id),
      station: stMap.get(r.station_id),
      delivery_events: await db.listDeliveryEvents(r.id),
    }))
  );

  const manualQueue = incidents.filter(
    (i) => i.overall_status === "PENDING_MANUAL_ROUTING"
  );

  return NextResponse.json({
    routes: enriched,
    manualQueue,
  });
}
