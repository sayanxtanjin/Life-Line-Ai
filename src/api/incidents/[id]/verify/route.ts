import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { adminVerifyIncidentSchema } from "@/lib/validation/schemas";
import { notifyUser } from "@/lib/notifications/service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const incident = await db.getIncidentById(id);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = adminVerifyIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid verification payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {};
    if (parsed.data.category) patch.category = parsed.data.category;
    if (parsed.data.severity) patch.severity = parsed.data.severity;
    if (parsed.data.verification_status) {
      patch.verification_status = parsed.data.verification_status;
    }
    if (parsed.data.overall_status) {
      patch.overall_status = parsed.data.overall_status;
      if (
        parsed.data.overall_status === "RESOLVED" ||
        parsed.data.overall_status === "CLOSED"
      ) {
        patch.resolved_at = new Date().toISOString();
      }
    }

    const updated = await db.updateIncident(incident.id, patch);

    await db.addIncidentUpdate({
      incident_id: incident.id,
      updated_by: ctx.user.id,
      previous_status: incident.overall_status,
      new_status: updated?.overall_status ?? incident.overall_status,
      notes:
        parsed.data.notes ||
        `Administrator updated verification (${updated?.verification_status}) / status (${updated?.overall_status})`,
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "INCIDENT_ADMIN_VERIFIED",
      entity_type: "incident",
      entity_id: incident.id,
      details: { ...patch, notes: parsed.data.notes },
    });

    if (incident.reporter_id) {
      const isResolved =
        updated?.overall_status === "RESOLVED" ||
        updated?.overall_status === "CLOSED";
      await notifyUser({
        userId: incident.reporter_id,
        incidentId: incident.id,
        title: isResolved
          ? `Incident resolved: ${incident.incident_number}`
          : `Incident status updated: ${incident.incident_number}`,
        message:
          parsed.data.notes ||
          `Current status: ${updated?.overall_status.replace(/_/g, " ")}`,
        type: isResolved ? "INCIDENT_RESOLVED" : "STATUS_CHANGED",
      });
    }

    return NextResponse.json({ incident: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}
