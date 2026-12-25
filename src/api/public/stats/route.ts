import { NextResponse } from "next/server";
import { db } from "@/lib/db/repository";
import { isDemoMode } from "@/lib/supabase/config";

export async function GET() {
  const [incidents, stations] = await Promise.all([
    db.listIncidents(),
    db.listStations(),
  ]);

  const total = incidents.length;
  const awaitingReview = incidents.filter((i) =>
    [
      "SUBMITTED",
      "AI_ANALYZED",
      "PENDING_MANUAL_ROUTING",
      "ROUTED",
      "AWAITING_MULTI_STATION_REVIEW",
    ].includes(i.overall_status)
  ).length;
  const underReview = incidents.filter((i) =>
    [
      "MULTI_STATION_REVIEW_STARTED",
      "PARTIAL_STATION_REVIEW_COMPLETED",
      "REQUIRED_STATION_REVIEWS_COMPLETED",
      "IN_PROGRESS",
    ].includes(i.overall_status)
  ).length;
  const resolved = incidents.filter((i) =>
    ["RESOLVED", "CLOSED"].includes(i.overall_status)
  ).length;

  return NextResponse.json({
    totalIncidents: total,
    awaitingReview,
    underReview,
    resolvedIncidents: resolved,
    activeStations: stations.filter(
      (s) => s.verification_status === "VERIFIED" && s.station_status === "ACTIVE"
    ).length,
    isDemoData: isDemoMode() || incidents.every((i) => i.is_demo),
  });
}
