import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { isDemoMode } from "@/lib/supabase/config";
import {
  allocateResourceSchema,
  createResourceSchema,
} from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (
    ctx.user.role !== "main_admin" &&
    ctx.user.role !== "station_admin" &&
    ctx.user.role !== "responder"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const incidentId = req.nextUrl.searchParams.get("incidentId") || undefined;
  const [resources, allocations, stations] = await Promise.all([
    db.listResources(),
    db.listResourceAllocations(incidentId),
    db.listStations(),
  ]);

  return NextResponse.json({ resources, allocations, stations });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createResourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid resource payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const resource = await db.createResource({
      name: parsed.data.name,
      category: parsed.data.category,
      station_id: parsed.data.station_id ?? null,
      total_quantity: parsed.data.total_quantity,
      available_quantity:
        parsed.data.available_quantity ?? parsed.data.total_quantity,
      unit: parsed.data.unit,
      notes: parsed.data.notes ?? null,
      is_demo: isDemoMode(),
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "RESOURCE_CREATED",
      entity_type: "resource",
      entity_id: resource.id,
      details: { name: resource.name, total_quantity: resource.total_quantity },
    });

    return NextResponse.json({ resource }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create resource" },
      { status: 500 }
    );
  }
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
    const parsed = allocateResourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid allocation payload" },
        { status: 400 }
      );
    }

    if (parsed.data.action === "return" && parsed.data.allocation_id) {
      const returned = await db.returnResourceAllocation(
        parsed.data.allocation_id
      );
      if (!returned) {
        return NextResponse.json(
          { error: "Allocation not found or already returned" },
          { status: 404 }
        );
      }
      await db.addAuditLog({
        actor_id: ctx.user.id,
        actor_name: ctx.user.full_name,
        action: "RESOURCE_RETURNED",
        entity_type: "resource_allocation",
        entity_id: returned.id,
        details: { incident_id: returned.incident_id },
      });
      return NextResponse.json({ allocation: returned });
    }

    if (!parsed.data.resource_id || !parsed.data.incident_id) {
      return NextResponse.json(
        { error: "resource_id and incident_id are required" },
        { status: 400 }
      );
    }

    const allocation = await db.allocateResource({
      resource_id: parsed.data.resource_id,
      incident_id: parsed.data.incident_id,
      allocated_by: ctx.user.id,
      quantity: parsed.data.quantity,
      notes: parsed.data.notes,
    });

    await db.addAuditLog({
      actor_id: ctx.user.id,
      actor_name: ctx.user.full_name,
      action: "RESOURCE_ALLOCATED",
      entity_type: "resource_allocation",
      entity_id: allocation.id,
      details: {
        resource_id: parsed.data.resource_id,
        incident_id: parsed.data.incident_id,
        quantity: parsed.data.quantity,
      },
    });

    return NextResponse.json({ allocation }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Allocation failed" },
      { status: 400 }
    );
  }
}
