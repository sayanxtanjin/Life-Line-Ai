import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { canManageStationStaff, isStationRole } from "@/lib/permissions/rbac";
import { hashPassword } from "@/lib/auth/crypto";
import { getLocalDb, persistLocalDb } from "@/lib/db/local-store";
import { isDemoMode, isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stationIdParam = req.nextUrl.searchParams.get("station_id");
  const stationId = stationIdParam || ctx.stationIds[0];

  if (!stationId) {
    return NextResponse.json({ members: [] });
  }

  if (
    ctx.user.role !== "main_admin" &&
    !(isStationRole(ctx.user.role) && ctx.stationIds.includes(stationId))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const members = await db.listStationMembers(stationId);
  return NextResponse.json({ members, stationId });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      station_id?: string;
      full_name?: string;
      email?: string;
      password?: string;
      station_role?: "station_admin" | "station_staff";
    };

    const stationId = body.station_id || ctx.stationIds[0];
    if (!stationId || !canManageStationStaff(ctx, stationId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!body.email || !body.full_name) {
      return NextResponse.json(
        { error: "Full name and email are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = body.email.trim().toLowerCase();
    const stationRole =
      body.station_role === "station_admin" ? "station_admin" : "station_staff";

    let user = await db.getProfileByEmail(normalizedEmail);
    if (!user) {
      const password = body.password || "StationStaff123!";
      if (isSupabaseAdminConfigured() && !isDemoMode()) {
        const sb = getSupabaseAdminClient()!;
        const { data, error } = await sb.auth.admin.createUser({
          email: normalizedEmail,
          password,
          email_confirm: true,
        });
        if (error || !data.user) {
          return NextResponse.json(
            { error: error?.message || "Unable to create staff user" },
            { status: 400 }
          );
        }
        user = await db.createProfile({
          id: data.user.id,
          full_name: body.full_name.trim(),
          email: normalizedEmail,
          phone: null,
          avatar_url: null,
          role: stationRole,
          account_status: "ACTIVE",
          preferred_language: "en",
          theme_preference: "system",
          notification_preferences: { in_app: true, email: false },
          privacy_preferences: {
            share_precise_location: true,
            hide_phone_from_public: true,
          },
          is_demo: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      } else {
        const now = new Date().toISOString();
        const userId = randomUUID();
        user = {
          id: userId,
          full_name: body.full_name.trim(),
          email: normalizedEmail,
          phone: null,
          avatar_url: null,
          role: stationRole,
          account_status: "ACTIVE",
          preferred_language: "en",
          theme_preference: "system",
          notification_preferences: { in_app: true, email: false },
          privacy_preferences: {
            share_precise_location: true,
            hide_phone_from_public: true,
          },
          is_demo: isDemoMode(),
          created_at: now,
          updated_at: now,
        };
        const store = getLocalDb();
        store.profiles.push(user);
        store.credentials.push({
          user_id: userId,
          email: normalizedEmail,
          password_hash: hashPassword(password),
          email_verified: true,
        });
        persistLocalDb();
      }
    } else if (user.role === "citizen") {
      await db.updateProfile(user.id, { role: stationRole });
    }

    const member = await db.addStationMember({
      station_id: stationId,
      user_id: user.id,
      station_role: stationRole,
      account_status: "ACTIVE",
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "STATION_MEMBER_ADDED",
      entity_type: "station_member",
      entity_id: member.id,
      details: { station_id: stationId, user_id: user.id, station_role: stationRole },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add member" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stationId = req.nextUrl.searchParams.get("station_id") || ctx.stationIds[0];
  const userId = req.nextUrl.searchParams.get("user_id");
  if (!stationId || !userId || !canManageStationStaff(ctx, stationId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (userId === ctx.user.id) {
    return NextResponse.json(
      { error: "You cannot remove yourself from your active station" },
      { status: 400 }
    );
  }

  const removed = await db.removeStationMember(stationId, userId);
  return NextResponse.json({ ok: removed });
}
