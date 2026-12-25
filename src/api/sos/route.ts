import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/session";
import { signSosTrackingToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db/repository";
import { incidentCategoryEnum } from "@/lib/validation/schemas";
import { isDemoMode } from "@/lib/supabase/config";
import { analyzeIncidentWithGemini } from "@/lib/gemini/analyze";
import { detectDuplicateCandidates } from "@/lib/duplicate-detection/detector";
import { executeMultiStationRouting } from "@/lib/routing/engine";
import { notifyMainAdmins } from "@/lib/notifications/service";

const sosPayloadSchema = z.object({
  category: incidentCategoryEnum.default("MEDICAL"),
  notes: z.string().trim().max(2000).optional(),
  contact_phone: z.string().trim().max(30).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  original_language: z.enum(["en", "bn"]).default("en"),
  idempotency_key: z.string().trim().max(120).nullable().optional(),
  use_demo_ai_simulation: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthContext();
    const body = await req.json();
    const parsed = sosPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid SOS request",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    if (input.idempotency_key) {
      const existing = await db.getIncidentByIdempotencyKey(
        input.idempotency_key
      );
      if (existing) {
        const routes = await db.listRoutes({ incidentId: existing.id });
        const stations = await db.listStations();
        const stMap = new Map(stations.map((s) => [s.id, s]));
        return NextResponse.json({
          incident: existing,
          routes: routes.map((r) => ({ ...r, station: stMap.get(r.station_id) })),
          trackingToken: signSosTrackingToken(existing.id),
          deduplicated: true,
        });
      }
    }

    const description =
      input.notes && input.notes.length >= 10
        ? `[URGENT SOS] ${input.notes}`
        : `[URGENT SOS SIGNAL] Immediate emergency assistance requested for ${input.category.replace(/_/g, " ")}.${input.notes ? ` Note: ${input.notes}` : ""}`;

    const locationDesc =
      input.latitude !== null &&
      input.latitude !== undefined &&
      input.longitude !== null &&
      input.longitude !== undefined
        ? `SOS GPS (${input.latitude}, ${input.longitude})`
        : "Public SOS signal (coordinates not provided)";

    let incident = await db.createIncident({
      reporter_id: ctx?.user.id ?? null,
      title: `SOS — ${input.category.replace(/_/g, " ")}`,
      description,
      original_language: input.original_language,
      category: input.category,
      ai_suggested_category: null,
      severity: "HIGH",
      ai_suggested_severity: null,
      ai_summary: null,
      reported_facts: [],
      reported_risks: [],
      recommended_actions: [],
      missing_information: [],
      ai_analysis_status: "PROCESSING",
      ai_error: null,
      ai_is_demo_mock: false,
      verification_status: "PENDING",
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      location_description: locationDesc,
      voice_transcript: null,
      contact_phone: input.contact_phone ?? ctx?.user.phone ?? null,
      overall_status: "SUBMITTED",
      assigned_to: null,
      idempotency_key: input.idempotency_key ?? null,
      is_demo: isDemoMode(),
      resolved_at: null,
    });

    await db.addIncidentUpdate({
      incident_id: incident.id,
      updated_by: ctx?.user.id ?? null,
      previous_status: null,
      new_status: "SUBMITTED",
      notes: ctx
        ? "Urgent SOS submitted by authenticated user"
        : "Urgent public SOS submitted without sign-in",
    });

    await notifyMainAdmins({
      incidentId: incident.id,
      title: `URGENT SOS: ${incident.incident_number}`,
      message: `${incident.category} SOS signal received (${locationDesc}).`,
      type: "URGENT_SOS",
    });

    const aiRes = await analyzeIncidentWithGemini({
      description,
      categoryHint: input.category,
      originalLanguage: input.original_language,
      locationDescription: locationDesc,
      allowDemoSimulation: Boolean(input.use_demo_ai_simulation ?? isDemoMode()),
    });

    if (aiRes.ok && aiRes.result) {
      incident =
        (await db.updateIncident(incident.id, {
          ai_suggested_category: aiRes.result.category,
          ai_suggested_severity: aiRes.result.severity,
          severity:
            aiRes.result.severity === "CRITICAL" ? "CRITICAL" : "HIGH",
          ai_summary: aiRes.result.summary,
          reported_facts: aiRes.result.reported_facts,
          reported_risks: aiRes.result.reported_risks,
          recommended_actions: aiRes.result.recommended_actions,
          missing_information: aiRes.result.missing_information,
          ai_analysis_status: "COMPLETED",
          ai_error: null,
          ai_is_demo_mock: aiRes.isDemoMock,
          overall_status: "AI_ANALYZED",
        })) ?? incident;
    } else {
      incident =
        (await db.updateIncident(incident.id, {
          ai_analysis_status: "FAILED",
          ai_error: aiRes.error ?? "AI service unavailable",
        })) ?? incident;
    }

    await detectDuplicateCandidates(incident);
    const routingResult = await executeMultiStationRouting(incident.id, {
      actorId: ctx?.user.id ?? null,
    });

    const finalIncident = (await db.getIncidentById(incident.id)) ?? incident;
    const stations = await db.listStations();
    const stMap = new Map(stations.map((s) => [s.id, s]));

    await db.addAuditLog({
      actor_id: ctx?.user.id ?? null,
      actor_name: ctx?.user.full_name ?? "Anonymous Public SOS",
      action: "SOS_SIGNAL_CREATED",
      entity_type: "incident",
      entity_id: finalIncident.id,
      details: {
        incident_number: finalIncident.incident_number,
        category: finalIncident.category,
        routes_created: routingResult.routes.length,
        authenticated: Boolean(ctx),
      },
    });

    return NextResponse.json(
      {
        incident: finalIncident,
        routes: routingResult.routes.map((r) => ({
          ...r,
          station: stMap.get(r.station_id),
        })),
        manualQueueReason: routingResult.manualQueueReason,
        trackingToken: signSosTrackingToken(finalIncident.id),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send SOS" },
      { status: 500 }
    );
  }
}
