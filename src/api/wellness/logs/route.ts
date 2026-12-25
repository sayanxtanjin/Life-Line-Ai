import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/session";
import { wellnessDb } from "@/lib/db/wellness-repository";

const createBodySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("wellness_log"),
    type: z.enum(["HYDRATION", "MOVEMENT", "MEAL", "EYE_POSTURE", "CUSTOM"]),
    label: z.string().trim().min(1).max(120),
    value: z.number().min(0).max(50000).default(1),
    unit: z.string().trim().min(1).max(30).default("entry"),
    note: z.string().trim().max(500).nullable().optional(),
    logged_at: z.string().optional(),
  }),
  z.object({
    kind: z.literal("sleep_log"),
    sleep_time: z.string().trim().min(3).max(20),
    wake_time: z.string().trim().min(3).max(20),
    duration_hours: z.number().min(0).max(24),
    quality_note: z.string().trim().max(600).nullable().optional(),
  }),
  z.object({
    kind: z.literal("mood_log"),
    mood_label: z.enum(["CALM", "GOOD", "OKAY", "TIRED", "STRESSED", "LOW"]),
    journal_text: z.string().trim().max(2000).nullable().optional(),
    reflection_prompt: z.string().trim().max(300).nullable().optional(),
  }),
  z.object({
    kind: z.literal("appointment"),
    entry_kind: z
      .enum(["APPOINTMENT", "VACCINATION", "NOTE", "DOCUMENT"])
      .default("APPOINTMENT"),
    title: z.string().trim().min(2).max(160),
    scheduled_at: z.string().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    document_name: z.string().trim().max(200).nullable().optional(),
  }),
  z.object({
    kind: z.literal("medication"),
    medication_name: z.string().trim().min(2).max(160),
    instructions: z.string().trim().min(2).max(400),
    reminder_times: z.array(z.string().trim().min(3).max(10)).min(1),
  }),
  z.object({
    kind: z.literal("medication_dose"),
    medication_id: z.string().uuid(),
    status: z.enum(["TAKEN", "MISSED"]),
  }),
]);

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    logs,
    sleepLogs,
    moodLogs,
    appointments,
    medications,
    reminders,
    preferences,
  ] = await Promise.all([
    wellnessDb.listLogs(ctx.user.id),
    wellnessDb.listSleepLogs(ctx.user.id),
    wellnessDb.listMoodLogs(ctx.user.id),
    wellnessDb.listAppointments(ctx.user.id),
    wellnessDb.listMedications(ctx.user.id),
    wellnessDb.listReminders(ctx.user.id),
    wellnessDb.getPreferences(ctx.user.id),
  ]);

  return NextResponse.json({
    logs,
    sleepLogs,
    moodLogs,
    appointments,
    medications,
    reminders,
    preferences,
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid wellness entry payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.kind === "wellness_log") {
      const log = await wellnessDb.createLog(ctx.user.id, {
        type: d.type,
        label: d.label,
        value: d.value,
        unit: d.unit,
        note: d.note ?? null,
        logged_at: d.logged_at,
      });
      return NextResponse.json({ log }, { status: 201 });
    }
    if (d.kind === "sleep_log") {
      const sleepLog = await wellnessDb.createSleepLog(ctx.user.id, {
        sleep_time: d.sleep_time,
        wake_time: d.wake_time,
        duration_hours: d.duration_hours,
        quality_note: d.quality_note ?? null,
      });
      return NextResponse.json({ sleepLog }, { status: 201 });
    }
    if (d.kind === "mood_log") {
      const moodLog = await wellnessDb.createMoodLog(ctx.user.id, {
        mood_label: d.mood_label,
        journal_text: d.journal_text ?? null,
        reflection_prompt: d.reflection_prompt ?? null,
      });
      return NextResponse.json({ moodLog }, { status: 201 });
    }
    if (d.kind === "appointment") {
      const appointment = await wellnessDb.createAppointment(ctx.user.id, {
        kind: d.entry_kind,
        title: d.title,
        scheduled_at: d.scheduled_at ?? null,
        notes: d.notes ?? null,
        document_name: d.document_name ?? null,
      });
      return NextResponse.json({ appointment }, { status: 201 });
    }
    if (d.kind === "medication") {
      const medication = await wellnessDb.createMedication(ctx.user.id, {
        medication_name: d.medication_name,
        instructions: d.instructions,
        reminder_times: d.reminder_times,
      });
      return NextResponse.json({ medication }, { status: 201 });
    }

    const updatedMed = await wellnessDb.logMedicationDose(
      ctx.user.id,
      d.medication_id,
      d.status
    );
    if (!updatedMed) {
      return NextResponse.json(
        { error: "Medication schedule not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ medication: updatedMed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save wellness log" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const prefSchema = z.object({
      family_sharing_enabled: z.boolean().optional(),
      trusted_contact_name: z.string().trim().max(120).nullable().optional(),
      trusted_contact_phone: z.string().trim().max(40).nullable().optional(),
      emergency_contacts: z
        .array(
          z.object({
            id: z.string(),
            name: z.string().trim().min(1).max(120),
            relation: z.string().trim().max(80),
            phone: z.string().trim().min(1).max(40),
          })
        )
        .optional(),
      accessibility_large_text: z.boolean().optional(),
      accessibility_high_contrast: z.boolean().optional(),
      busy_hours: z.string().trim().max(60).nullable().optional(),
      quiet_hours: z.string().trim().max(60).nullable().optional(),
    });

    const parsed = prefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid preferences payload" },
        { status: 400 }
      );
    }

    const preferences = await wellnessDb.updatePreferences(
      ctx.user.id,
      parsed.data
    );
    return NextResponse.json({ preferences });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update preferences" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const kind = req.nextUrl.searchParams.get("kind") || "";
  const id = req.nextUrl.searchParams.get("id") || "";

  if (kind === "ALL") {
    await wellnessDb.deleteAllPersonalWellnessData(ctx.user.id);
    return NextResponse.json({ ok: true });
  }

  if (!id) {
    return NextResponse.json({ error: "Record id is required" }, { status: 400 });
  }

  let deleted = false;
  if (kind === "mood_log") deleted = await wellnessDb.deleteMoodLog(ctx.user.id, id);
  else if (kind === "sleep_log") deleted = await wellnessDb.deleteSleepLog(ctx.user.id, id);
  else if (kind === "wellness_log") deleted = await wellnessDb.deleteLog(ctx.user.id, id);
  else if (kind === "appointment") deleted = await wellnessDb.deleteAppointment(ctx.user.id, id);

  if (!deleted) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
