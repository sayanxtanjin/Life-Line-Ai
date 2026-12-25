import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { responderUpdateSchema } from "@/lib/validation/schemas";
import { notifyMainAdmins, notifyUser } from "@/lib/notifications/service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const assignment = await db.getAssignmentById(id);
  if (!assignment) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }
  if (
    ctx.user.role !== "main_admin" &&
    assignment.responder_id !== ctx.user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const incident = await db.getIncidentById(assignment.incident_id);
  return NextResponse.json({ assignment, incident });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const assignment = await db.getAssignmentById(id);
  if (!assignment) {
    return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
  }
  if (
    ctx.user.role !== "main_admin" &&
    assignment.responder_id !== ctx.user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = responderUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid assignment update" },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const notes = [...(assignment.progress_notes || [])];
    if (parsed.data.note?.trim()) {
      notes.push({
        id: randomUUID(),
        note: parsed.data.note.trim(),
        author_id: ctx.user.id,
        author_name: ctx.user.full_name,
        created_at: now,
      });
    }

    const patch: Record<string, unknown> = {
      progress_notes: notes,
    };
    if (parsed.data.assignment_status) {
      patch.assignment_status = parsed.data.assignment_status;
      if (
        parsed.data.assignment_status === "ACKNOWLEDGED" &&
        !assignment.acknowledged_at
      ) {
        patch.acknowledged_at = now;
      }
      if (parsed.data.assignment_status === "COMPLETED") {
        patch.completed_at = now;
      }
    }

    const updated = await db.updateAssignment(assignment.id, patch);
    const incident = await db.getIncidentById(assignment.incident_id);

    if (incident) {
      await db.addIncidentUpdate({
        incident_id: incident.id,
        updated_by: ctx.user.id,
        previous_status: incident.overall_status,
        new_status: incident.overall_status,
        notes: `Responder (${ctx.user.full_name}) [${updated?.assignment_status}]: ${parsed.data.note || "Updated assignment"}`,
      });

      await notifyMainAdmins({
        incidentId: incident.id,
        title: `Responder update: ${incident.incident_number}`,
        message: `${ctx.user.full_name} marked ${updated?.assignment_status}`,
        type: "RESPONDER_UPDATE",
      });

      if (incident.reporter_id && parsed.data.assignment_status === "COMPLETED") {
        await notifyUser({
          userId: incident.reporter_id,
          incidentId: incident.id,
          title: `Field task update: ${incident.incident_number}`,
          message: `Assigned responder completed field task update.`,
          type: "RESPONDER_UPDATE",
        });
      }
    }

    return NextResponse.json({ assignment: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
