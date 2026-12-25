import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { adminSettingsSchema } from "@/lib/validation/schemas";

export async function GET() {
  const ctx = await getAuthContext();
  const settings = await db.getAdminSettings();
  if (ctx?.user.role === "main_admin") {
    return NextResponse.json({ settings });
  }
  return NextResponse.json({
    settings: {
      allow_guest_reporting: settings.allow_guest_reporting,
      allow_anonymous_reporting: settings.allow_anonymous_reporting,
      ai_uncertainty_banner: settings.ai_uncertainty_banner,
      default_map_heatmap_enabled: settings.default_map_heatmap_enabled,
    },
  });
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
    const body = await req.json();
    const parsed = adminSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload" },
        { status: 400 }
      );
    }

    const updated = await db.updateAdminSettings(parsed.data);
    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "ADMIN_SETTINGS_UPDATED",
      entity_type: "admin_settings",
      entity_id: "default",
      details: parsed.data,
    });
    return NextResponse.json({ settings: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
