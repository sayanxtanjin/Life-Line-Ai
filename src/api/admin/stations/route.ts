import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { createStationSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createStationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid station data",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const station = await db.createStation({
      ...parsed.data,
      station_status: "PENDING_VERIFICATION",
      verification_status: "PENDING",
      integration_status: parsed.data.contact_information?.webhook_url
        ? "EXTERNAL_CONFIGURED"
        : "INTERNAL_ONLY",
    });

    await db.addCoverageArea({
      station_id: station.id,
      coverage_name: `${station.station_name} Primary Coverage`,
      coverage_geometry: {
        type: "Circle",
        center: [station.latitude, station.longitude],
        radius_km: station.coverage_area.radius_km ?? 25,
      },
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "STATION_CREATED",
      entity_type: "service_station",
      entity_id: station.id,
      details: { station_name: station.station_name, station_type: station.station_type },
    });

    return NextResponse.json({ station }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create station" },
      { status: 500 }
    );
  }
}
