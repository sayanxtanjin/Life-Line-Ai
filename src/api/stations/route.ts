import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { isStationRole } from "@/lib/permissions/rbac";

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const scope = req.nextUrl.searchParams.get("scope");
  const allStations = await db.listStations();

  if (scope === "mine" && isStationRole(ctx.user.role)) {
    const myStations = allStations.filter((s) => ctx.stationIds.includes(s.id));
    const allRoutes = await db.listRoutes();
    const myRoutes = allRoutes.filter((r) =>
      ctx.stationIds.includes(r.station_id)
    );
    const incidents = await db.listIncidents();
    const incMap = new Map(incidents.map((i) => [i.id, i]));
    const stationMap = new Map(allStations.map((s) => [s.id, s]));

    const enrichedRoutes = myRoutes.map((r) => ({
      ...r,
      station: stationMap.get(r.station_id),
      incident: incMap.get(r.incident_id),
    }));

    return NextResponse.json({
      stations: myStations,
      routes: enrichedRoutes,
    });
  }

  const visibleStations =
    ctx.user.role === "main_admin"
      ? allStations
      : allStations.filter(
          (s) =>
            ctx.stationIds.includes(s.id) ||
            (s.verification_status === "VERIFIED" && s.station_status === "ACTIVE")
        );

  return NextResponse.json({ stations: visibleStations });
}
