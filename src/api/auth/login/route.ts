import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  authenticateWithPassword,
} from "@/lib/auth/session";
import { signSessionToken } from "@/lib/auth/crypto";
import { loginSchema } from "@/lib/validation/schemas";
import { getRoleDashboardPath } from "@/lib/permissions/rbac";
import { db } from "@/lib/db/repository";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid login payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await authenticateWithPassword(
      parsed.data.email,
      parsed.data.password
    );
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    const memberships = await db.getUserStationMemberships(result.user.id);
    await db.addAuditLog({
      actor_id: result.user.id,
      actor_name: result.user.full_name,
      action: "USER_LOGIN",
      entity_type: "profile",
      entity_id: result.user.id,
      details: { role: result.user.role },
    });

    const token = result.accessToken || signSessionToken(result.user.id);

    const res = NextResponse.json({
      user: result.user,
      token,
      stationIds: memberships.map((m) => m.station_id),
      redirectTo: getRoleDashboardPath(result.user.role),
    });
    attachSessionCookie(res, result.user.id);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
