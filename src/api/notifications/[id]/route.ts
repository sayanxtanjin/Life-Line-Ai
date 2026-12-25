import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const ok = await db.markNotificationRead(id, ctx.user.id);
  if (!ok) {
    return NextResponse.json(
      { error: "Notification not found" },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true });
}
