import { NextRequest, NextResponse } from "next/server";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getAuthContext } from "@/lib/auth/session";
import { verifyUploadToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db/repository";
import { canViewIncident } from "@/lib/permissions/rbac";
import { LOCAL_UPLOADS_DIR } from "@/lib/db/local-store";
import { isDemoMode, isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  const token = req.nextUrl.searchParams.get("token") || "";
  const { id } = await context.params;

  const hasValidToken = verifyUploadToken(token, id);
  if (!ctx && !hasValidToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const attachment = await db.getAttachmentById(id);
  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  // Allow valid upload preview token or original uploader; otherwise verify incident RBAC
  if (!hasValidToken && (!ctx || attachment.uploaded_by !== ctx.user.id)) {
    const incident = await db.getIncidentById(attachment.incident_id);
    if (!incident || !ctx) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const [routes, assignments] = await Promise.all([
      db.listRoutes({ incidentId: incident.id }),
      db.listAssignments({ incidentId: incident.id }),
    ]);
    if (!canViewIncident(ctx, incident, routes, assignments)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (isSupabaseAdminConfigured() && !isDemoMode()) {
    const sb = getSupabaseAdminClient()!;
    const { data, error } = await sb.storage
      .from("incident-attachments")
      .download(attachment.storage_path);
    if (error || !data) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const buf = Buffer.from(await data.arrayBuffer());
    return new NextResponse(buf, {
      headers: {
        "Content-Type": attachment.mime_type,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  const filePath = join(/*turbopackIgnore: true*/ LOCAL_UPLOADS_DIR, attachment.storage_path);
  if (!existsSync(filePath)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
  const buf = readFileSync(filePath);
  return new NextResponse(buf, {
    headers: {
      "Content-Type": attachment.mime_type,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
