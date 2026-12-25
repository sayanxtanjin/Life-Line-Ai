import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";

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
  const body = (await req.json()) as {
    review_status?: "CONFIRMED_DUPLICATE" | "DISMISSED";
  };

  if (
    body.review_status !== "CONFIRMED_DUPLICATE" &&
    body.review_status !== "DISMISSED"
  ) {
    return NextResponse.json(
      { error: "review_status must be CONFIRMED_DUPLICATE or DISMISSED" },
      { status: 400 }
    );
  }

  const updated = await db.updateDuplicateCandidate(id, {
    review_status: body.review_status,
    reviewed_by: ctx.user.id,
  });
  if (!updated) {
    return NextResponse.json(
      { error: "Duplicate candidate not found" },
      { status: 404 }
    );
  }

  if (body.review_status === "CONFIRMED_DUPLICATE") {
    await db.updateIncident(updated.incident_id, {
      verification_status: "DUPLICATE",
    });
  }

  await db.addAuditLog({
    actor_id: ctx.user.id,
    actor_name: ctx.user.full_name,
    action: `DUPLICATE_${body.review_status}`,
    entity_type: "duplicate_candidate",
    entity_id: id,
    details: { incident_id: updated.incident_id },
  });

  return NextResponse.json({ candidate: updated });
}
