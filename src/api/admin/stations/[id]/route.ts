import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { updateStationSchema } from "@/lib/validation/schemas";

export async function GET(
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
  const station = await db.getStationById(id);
  if (!station) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  const [members, coverageAreas, routes, incidents] = await Promise.all([
    db.listStationMembers(station.id),
    db.listCoverageAreas(station.id),
    db.listRoutes({ stationId: station.id }),
    db.listIncidents(),
  ]);

  const incMap = new Map(incidents.map((i) => [i.id, i]));

  return NextResponse.json({
    station,
    members,
    coverageAreas,
    routes: routes.map((r) => ({ ...r, incident: incMap.get(r.incident_id) })),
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
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateStationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await db.getStationById(id);
  if (!existing) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  const updated = await db.updateStation(id, {
    ...parsed.data,
    contact_information: parsed.data.contact_information
      ? { ...existing.contact_information, ...parsed.data.contact_information }
      : existing.contact_information,
    coverage_area: parsed.data.coverage_area
      ? { ...existing.coverage_area, ...parsed.data.coverage_area }
      : existing.coverage_area,
  });

  await db.addAuditLog({
    actor_id: ctx.user.id,
    actor_name: ctx.user.full_name,
    action: "STATION_UPDATED",
    entity_type: "service_station",
    entity_id: id,
    details: parsed.data,
  });

  return NextResponse.json({ station: updated });
}
