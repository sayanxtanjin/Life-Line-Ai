import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, clearSessionCookie } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { updateProfileSchema } from "@/lib/validation/schemas";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { getLocalDb, persistLocalDb } from "@/lib/db/local-store";
import { isDemoMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    // Explicitly strip privileged fields to prevent self role escalation
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid profile payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const updated = await db.updateProfile(ctx.user.id, parsed.data);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      current_password?: string;
      new_password?: string;
    };
    if (!body.new_password || body.new_password.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters" },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured() && !isDemoMode()) {
      const sb = await getSupabaseServerClient();
      if (!sb) {
        return NextResponse.json(
          { error: "Supabase auth unavailable" },
          { status: 500 }
        );
      }
      const { error } = await sb.auth.updateUser({
        password: body.new_password,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    const store = getLocalDb();
    const cred = store.credentials.find((c) => c.user_id === ctx.user.id);
    if (!cred) {
      return NextResponse.json(
        { error: "Credential record not found" },
        { status: 404 }
      );
    }
    if (
      !body.current_password ||
      !verifyPassword(body.current_password, cred.password_hash)
    ) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }
    cred.password_hash = hashPassword(body.new_password);
    persistLocalDb();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Password change failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role === "main_admin") {
    return NextResponse.json(
      { error: "Main administrator account cannot be self-deleted." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { password?: string };
    if (!isSupabaseConfigured() || isDemoMode()) {
      const store = getLocalDb();
      const cred = store.credentials.find((c) => c.user_id === ctx.user.id);
      if (cred) {
        if (!body.password || !verifyPassword(body.password, cred.password_hash)) {
          return NextResponse.json(
            { error: "Password confirmation is incorrect." },
            { status: 400 }
          );
        }
      }
    }

    await db.deleteCitizenAccount(ctx.user.id);
    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "ACCOUNT_CLOSED",
      entity_type: "profile",
      entity_id: ctx.user.id,
      details: { role: ctx.user.role },
    });
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Account deletion failed" },
      { status: 500 }
    );
  }
}
