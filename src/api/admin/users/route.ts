import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { appRoleEnum } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const role = sp.get("role") || "";
  const search = (sp.get("search") || "").trim().toLowerCase();
  const status = sp.get("status") || "";

  let users = await db.listProfiles();
  if (role) users = users.filter((u) => u.role === role);
  if (status) users = users.filter((u) => u.account_status === status);
  if (search) {
    users = users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(search) ||
        u.email.toLowerCase().includes(search)
    );
  }

  return NextResponse.json({ users });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      user_id?: string;
      role?: string;
      account_status?: "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";
      station_id?: string;
    };

    if (!body.user_id) {
      return NextResponse.json({ error: "user_id is required" }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (body.role) {
      const parsedRole = appRoleEnum.safeParse(body.role);
      if (!parsedRole.success) {
        return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      }
      patch.role = parsedRole.data;
    }
    if (body.account_status) {
      patch.account_status = body.account_status;
    }

    const updated = await db.updateProfile(body.user_id, patch);
    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (
      body.station_id &&
      (updated.role === "station_admin" || updated.role === "station_staff")
    ) {
      await db.addStationMember({
        station_id: body.station_id,
        user_id: updated.id,
        station_role:
          updated.role === "station_admin" ? "station_admin" : "station_staff",
        account_status: "ACTIVE",
      });
    }

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "USER_ACCOUNT_UPDATED",
      entity_type: "profile",
      entity_id: updated.id,
      details: patch,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user" },
      { status: 500 }
    );
  }
}
