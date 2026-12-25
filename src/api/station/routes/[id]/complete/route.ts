import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { performStationRouteTransition } from "@/lib/routing/station-actions";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { note?: string };
  const note =
    body.note?.trim() || "Station completed its independent incident review.";

  const result = await performStationRouteTransition({
    ctx,
    routeId: id,
    nextRecipientStatus: "COMPLETED",
    reviewType: "COMPLETION",
    note,
    notificationTitlePrefix: "Station review completed",
    notificationType: "STATION_COMPLETED",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    route: result.route,
    incident: result.incident,
  });
}
