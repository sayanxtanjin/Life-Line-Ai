import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { isStationRole } from "@/lib/permissions/rbac";
import { incidentMessageSchema } from "@/lib/validation/schemas";
import { notifyUser } from "@/lib/notifications/service";

async function canAccessIncidentMessages(
  ctx: NonNullable<Awaited<ReturnType<typeof getAuthContext>>>,
  incidentId: string
): Promise<boolean> {
  if (ctx.user.role === "main_admin") return true;
  if (ctx.user.role === "responder") {
    const assignments = await db.listAssignments({
      incidentId,
      responderId: ctx.user.id,
    });
    return assignments.length > 0;
  }
  if (isStationRole(ctx.user.role)) {
    const routes = await db.listRoutes({ incidentId });
    return routes.some((r) => ctx.stationIds.includes(r.station_id));
  }
  return false;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  if (!(await canAccessIncidentMessages(ctx, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const messages = await db.listIncidentMessages(id);
  return NextResponse.json({ messages });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const incident = await db.getIncidentById(id);
  if (!incident) {
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  }
  if (!(await canAccessIncidentMessages(ctx, id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = incidentMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Message text is required" },
        { status: 400 }
      );
    }

    const msg = await db.createIncidentMessage({
      incident_id: id,
      sender_id: ctx.user.id,
      sender_name: ctx.user.full_name,
      sender_role: ctx.user.role,
      message: parsed.data.message,
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "INCIDENT_MESSAGE_SENT",
      entity_type: "incident_message",
      entity_id: msg.id,
      details: { incident_id: id, sender_role: ctx.user.role },
    });

    // Notify counterparty (assigned responders or main admins)
    const assignments = await db.listAssignments({ incidentId: id });
    if (ctx.user.role === "main_admin") {
      for (const a of assignments) {
        await notifyUser({
          userId: a.responder_id,
          incidentId: id,
          title: `Command message on ${incident.incident_number}`,
          message: parsed.data.message.slice(0, 120),
          type: "INCIDENT_MESSAGE",
        });
      }
    } else if (ctx.user.role === "responder") {
      const { notifyMainAdmins } = await import("@/lib/notifications/service");
      await notifyMainAdmins({
        incidentId: id,
        title: `Responder message on ${incident.incident_number}`,
        message: `${ctx.user.full_name}: ${parsed.data.message.slice(0, 120)}`,
        type: "INCIDENT_MESSAGE",
      });
    }

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send message" },
      { status: 500 }
    );
  }
}
