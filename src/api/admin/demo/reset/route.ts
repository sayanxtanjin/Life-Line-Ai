import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";

export async function POST() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const result = await db.resetDemoData();
  await db.addAuditLog({
    actor_id: ctx.user.id,
    actor_name: ctx.user.full_name,
    action: "DEMO_DATA_RESET",
    entity_type: "system",
    entity_id: "demo-seed",
    details: result,
  });

  return NextResponse.json({ ok: true, ...result });
}
