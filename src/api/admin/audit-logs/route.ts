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

  const [logs, profiles] = await Promise.all([
    db.listAuditLogs(250),
    db.listProfiles(),
  ]);
  const pMap = new Map(profiles.map((p) => [p.id, p]));

  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      actor_name:
        l.actor_name ||
        (l.actor_id ? pMap.get(l.actor_id)?.full_name : "System"),
    })),
  });
}
