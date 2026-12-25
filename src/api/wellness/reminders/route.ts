import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/session";
import { wellnessDb } from "@/lib/db/wellness-repository";

const createReminderSchema = z.object({
  category: z.enum([
    "HYDRATION",
    "SLEEP",
    "MOVEMENT",
    "MEAL",
    "MEDICATION",
    "EYE_POSTURE",
    "APPOINTMENT",
    "CUSTOM",
  ]),
  title: z.string().trim().min(2).max(160),
  schedule_time: z.string().trim().min(3).max(10),
  frequency: z.enum(["DAILY", "WEEKDAYS", "CUSTOM"]).default("DAILY"),
  family_shared: z.boolean().default(false),
  notes: z.string().trim().max(400).nullable().optional(),
});

const patchReminderSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(2).max(160).optional(),
  schedule_time: z.string().trim().min(3).max(10).optional(),
  frequency: z.enum(["DAILY", "WEEKDAYS", "CUSTOM"]).optional(),
  enabled: z.boolean().optional(),
  snooze_until: z.string().nullable().optional(),
  family_shared: z.boolean().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const reminders = await wellnessDb.listReminders(ctx.user.id);
  return NextResponse.json({ reminders });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createReminderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reminder payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const reminder = await wellnessDb.createReminder(ctx.user.id, {
    category: parsed.data.category,
    title: parsed.data.title,
    schedule_time: parsed.data.schedule_time,
    frequency: parsed.data.frequency,
    enabled: true,
    snooze_until: null,
    family_shared: parsed.data.family_shared,
    notes: parsed.data.notes ?? null,
  });

  return NextResponse.json({ reminder }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = patchReminderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const { id, ...patch } = parsed.data;
  const updated = await wellnessDb.updateReminder(ctx.user.id, id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
  }
  return NextResponse.json({ reminder: updated });
}

export async function DELETE(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Reminder id required" }, { status: 400 });
  }
  const ok = await wellnessDb.deleteReminder(ctx.user.id, id);
  if (!ok) {
    return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
