import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.user.role !== "responder" && ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [assignments, incidents, profiles] = await Promise.all([
    db.listAssignments(
      ctx.user.role === "responder" ? { responderId: ctx.user.id } : undefined
    ),
    db.listIncidents(),
    db.listProfiles(),
  ]);

  const incMap = new Map(incidents.map((i) => [i.id, i]));
  const pMap = new Map(profiles.map((p) => [p.id, p]));

  return NextResponse.json({
    assignments: assignments.map((a) => ({
      ...a,
      incident: incMap.get(a.incident_id) ?? null,
      responder: pMap.get(a.responder_id) ?? null,
    })),
  });
}
