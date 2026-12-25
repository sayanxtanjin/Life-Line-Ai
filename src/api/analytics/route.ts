import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { isStationRole } from "@/lib/permissions/rbac";

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.user.role !== "main_admin" && !isStationRole(ctx.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const range = sp.get("range") || "30d";
  const fromParam = sp.get("from");
  const toParam = sp.get("to");

  const now = Date.now();
  let startMs = now - 30 * 24 * 3600 * 1000;
  let endMs = now;

  if (range === "today") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    startMs = today.getTime();
  } else if (range === "7d") {
    startMs = now - 7 * 24 * 3600 * 1000;
  } else if (range === "90d") {
    startMs = now - 90 * 24 * 3600 * 1000;
  } else if (range === "custom" && fromParam) {
    startMs = new Date(fromParam).getTime();
    if (toParam) endMs = new Date(toParam).getTime() + 24 * 3600 * 1000;
  }

  const [allIncidents, allRoutes, stations, allAssignments, allDuplicates] =
    await Promise.all([
      db.listIncidents(),
      db.listRoutes(),
      db.listStations(),
      db.listAssignments(),
      db.listDuplicateCandidates(),
    ]);

  let scopedRoutes = allRoutes;
  let scopedIncidents = allIncidents;

  if (isStationRole(ctx.user.role)) {
    scopedRoutes = allRoutes.filter((r) =>
      ctx.stationIds.includes(r.station_id)
    );
    const incIdSet = new Set(scopedRoutes.map((r) => r.incident_id));
    scopedIncidents = allIncidents.filter((i) => incIdSet.has(i.id));
  }

  const filteredIncidents = scopedIncidents.filter((i) => {
    const ts = new Date(i.created_at).getTime();
    return ts >= startMs && ts <= endMs;
  });

  const filteredIncidentIds = new Set(filteredIncidents.map((i) => i.id));
  const filteredRoutes = scopedRoutes.filter((r) =>
    filteredIncidentIds.has(r.incident_id)
  );

  const byCategory: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const dailyMap = new Map<string, { date: string; total: number; resolved: number }>();

  for (const inc of filteredIncidents) {
    byCategory[inc.category] = (byCategory[inc.category] || 0) + 1;
    bySeverity[inc.severity] = (bySeverity[inc.severity] || 0) + 1;
    byStatus[inc.overall_status] = (byStatus[inc.overall_status] || 0) + 1;

    const dayKey = inc.created_at.slice(0, 10);
    const cur = dailyMap.get(dayKey) || { date: dayKey, total: 0, resolved: 0 };
    cur.total += 1;
    if (inc.overall_status === "RESOLVED" || inc.overall_status === "CLOSED") {
      cur.resolved += 1;
    }
    dailyMap.set(dayKey, cur);
  }

  const stationStats = stations
    .filter((s) =>
      ctx.user.role === "main_admin" ? true : ctx.stationIds.includes(s.id)
    )
    .map((st) => {
      const stRoutes = filteredRoutes.filter((r) => r.station_id === st.id);
      const totalRouted = stRoutes.length;
      const acknowledged = stRoutes.filter((r) => Boolean(r.acknowledged_at)).length;
      const completed = stRoutes.filter(
        (r) => r.recipient_status === "COMPLETED"
      ).length;
      const failed = stRoutes.filter((r) => r.recipient_status === "FAILED").length;
      return {
        station_id: st.id,
        station_name: st.station_name,
        station_type: st.station_type,
        total_routed: totalRouted,
        acknowledged,
        acknowledgement_rate:
          totalRouted > 0 ? Math.round((acknowledged / totalRouted) * 100) : 0,
        completed,
        completion_rate:
          totalRouted > 0 ? Math.round((completed / totalRouted) * 100) : 0,
        failed,
      };
    });

  const multiStationCount = filteredIncidents.filter((inc) => {
    const count = filteredRoutes.filter(
      (r) => r.incident_id === inc.id && r.recipient_status !== "CANCELLED"
    ).length;
    return count > 1;
  }).length;

  const reviewMinutesList: number[] = [];
  const assignMinutesList: number[] = [];
  const resolveHoursList: number[] = [];

  for (const inc of filteredIncidents) {
    const createdMs = new Date(inc.created_at).getTime();
    const incRoutes = filteredRoutes.filter((r) => r.incident_id === inc.id);
    const firstReviewRoute = incRoutes
      .map((r) => r.reviewed_at || r.acknowledged_at)
      .filter((d): d is string => Boolean(d))
      .sort()[0];
    if (firstReviewRoute) {
      const diffMin = Math.max(
        0,
        (new Date(firstReviewRoute).getTime() - createdMs) / 60000
      );
      reviewMinutesList.push(diffMin);
    }

    const incAssign = allAssignments
      .filter((a) => a.incident_id === inc.id)
      .sort((a, b) => a.assigned_at.localeCompare(b.assigned_at))[0];
    if (incAssign) {
      const diffMin = Math.max(
        0,
        (new Date(incAssign.assigned_at).getTime() - createdMs) / 60000
      );
      assignMinutesList.push(diffMin);
    }

    if (inc.resolved_at) {
      const diffHr = Math.max(
        0,
        (new Date(inc.resolved_at).getTime() - createdMs) / 3600000
      );
      resolveHoursList.push(diffHr);
    }
  }

  const avg = (arr: number[]) =>
    arr.length > 0
      ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10
      : null;

  const filteredDuplicates = allDuplicates.filter((d) =>
    filteredIncidentIds.has(d.incident_id)
  );

  return NextResponse.json({
    summary: {
      totalIncidents: filteredIncidents.length,
      pendingReview: filteredIncidents.filter(
        (i) => i.verification_status === "PENDING"
      ).length,
      criticalIncidents: filteredIncidents.filter(
        (i) => i.severity === "CRITICAL"
      ).length,
      activeRouting: filteredRoutes.filter((r) =>
        ["QUEUED", "SENT", "DELIVERED", "ACKNOWLEDGED", "UNDER_REVIEW"].includes(
          r.recipient_status
        )
      ).length,
      awaitingAcknowledgement: filteredRoutes.filter((r) =>
        ["QUEUED", "SENT", "DELIVERED"].includes(r.recipient_status)
      ).length,
      multiStationIncidents: multiStationCount,
      deliveryFailures: filteredRoutes.filter(
        (r) => r.recipient_status === "FAILED"
      ).length,
      resolvedIncidents: filteredIncidents.filter(
        (i) => i.overall_status === "RESOLVED" || i.overall_status === "CLOSED"
      ).length,
      rejectedIncidents: filteredIncidents.filter(
        (i) =>
          i.overall_status === "REJECTED" || i.verification_status === "REJECTED"
      ).length,
      duplicateReportsCount: filteredDuplicates.length,
      avgTimeToFirstReviewMinutes: avg(reviewMinutesList),
      avgTimeToAssignmentMinutes: avg(assignMinutesList),
      avgTimeToResolutionHours: avg(resolveHoursList),
    },
    dailyTrends: Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
    categoryDistribution: Object.entries(byCategory).map(([name, value]) => ({
      name,
      value,
    })),
    severityDistribution: Object.entries(bySeverity).map(([name, value]) => ({
      name,
      value,
    })),
    statusDistribution: Object.entries(byStatus).map(([name, value]) => ({
      name,
      value,
    })),
    stationStats,
  });
}
