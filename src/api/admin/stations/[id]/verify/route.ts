import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";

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
  const body = (await req.json().catch(() => ({}))) as {
    verification_status?: "VERIFIED" | "REJECTED";
    station_status?: "ACTIVE" | "INACTIVE";
  };

  const verificationStatus =
    body.verification_status === "REJECTED" ? "REJECTED" : "VERIFIED";
  const stationStatus =
    body.station_status ||
    (verificationStatus === "VERIFIED" ? "ACTIVE" : "INACTIVE");

  const updated = await db.updateStation(id, {
    verification_status: verificationStatus,
    station_status: stationStatus,
  });
  if (!updated) {
    return NextResponse.json({ error: "Station not found" }, { status: 404 });
  }

  await db.addAuditLog({
    actor_id: ctx.user.id,
    actor_name: ctx.user.full_name,
    action: `STATION_${verificationStatus}`,
    entity_type: "service_station",
    entity_id: id,
    details: { verification_status: verificationStatus, station_status: stationStatus },
  });

  return NextResponse.json({ station: updated });
}
