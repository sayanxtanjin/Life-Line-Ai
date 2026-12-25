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
  const body = (await req.json().catch(() => ({}))) as {
    note?: string;
    status?: "UNDER_REVIEW" | "ACCEPTED";
  };
  const nextStatus =
    body.status === "ACCEPTED" ? "ACCEPTED" : "UNDER_REVIEW";
  const note =
    body.note?.trim() ||
    (nextStatus === "ACCEPTED"
      ? "Station accepted incident for coordination."
      : "Station began formal review of reported incident details.");

  const result = await performStationRouteTransition({
    ctx,
    routeId: id,
    nextRecipientStatus: nextStatus,
    reviewType: "REVIEW_STARTED",
    note,
    notificationTitlePrefix: "Station review started",
    notificationType: "STATION_REVIEW_STARTED",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    route: result.route,
    incident: result.incident,
  });
}
