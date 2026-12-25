import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { assignResponderSchema } from "@/lib/validation/schemas";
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
    const parsed = assignResponderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid responder assignment" },
        { status: 400 }
      );
    }

    const responder = await db.getProfileById(parsed.data.responder_id);
    if (!responder || responder.role !== "responder") {
      return NextResponse.json(
        { error: "Selected user is not an active responder" },
        { status: 400 }
      );
    }

    const assignment = await db.createAssignment({
      incident_id: incident.id,
      responder_id: responder.id,
      assigned_by: ctx.user.id,
      assignment_status: "ASSIGNED",
      instructions: parsed.data.instructions || null,
      progress_notes: [],
    });

    await db.updateIncident(incident.id, { assigned_to: responder.id });
    await db.addIncidentUpdate({
      incident_id: incident.id,
      updated_by: ctx.user.id,
      previous_status: incident.overall_status,
      new_status: incident.overall_status,
      notes: `Assigned field responder: ${responder.full_name}`,
    });

    await notifyUser({
      userId: responder.id,
      incidentId: incident.id,
      title: `New field assignment: ${incident.incident_number}`,
      message:
        parsed.data.instructions ||
        `${incident.category} at ${incident.location_description || "location on file"}`,
      type: "RESPONDER_ASSIGNED",
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "RESPONDER_ASSIGNED",
      entity_type: "incident_assignment",
      entity_id: assignment.id,
      details: { incident_id: incident.id, responder_id: responder.id },
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assignment failed" },
      { status: 500 }
    );
  }
}
