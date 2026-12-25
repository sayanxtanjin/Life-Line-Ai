import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { routingRuleSchema } from "@/lib/validation/schemas";

export async function PATCH(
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
  const body = await req.json();
  const parsed = routingRuleSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid rule update" }, { status: 400 });
  }

  const updated = await db.updateRoutingRule(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  }

  await db.addAuditLog({
    actor_id: ctx.user.id,
    actor_name: ctx.user.full_name,
    action: "ROUTING_RULE_UPDATED",
    entity_type: "routing_rule",
    entity_id: id,
    details: parsed.data,
  });

  return NextResponse.json({ rule: updated });
}
