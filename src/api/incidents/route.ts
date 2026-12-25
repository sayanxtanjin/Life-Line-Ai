import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { signSosTrackingToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db/repository";
import { createIncidentSchema } from "@/lib/validation/schemas";
import { isStationRole } from "@/lib/permissions/rbac";
import { isDemoMode } from "@/lib/supabase/config";
import {
  analyzeIncidentWithGemini,
  analyzeSingleImageWithGemini,
} from "@/lib/gemini/analyze";
import { loadAttachmentImageParts } from "@/lib/uploads/loader";
import { extractExifGpsFromBase64 } from "@/lib/uploads/exif-gps";
import { reverseGeocodeServer } from "@/lib/location/reverse-server";
import { detectDuplicateCandidates } from "@/lib/duplicate-detection/detector";
import { executeMultiStationRouting } from "@/lib/routing/engine";
import { notifyMainAdmins, notifyUser } from "@/lib/notifications/service";

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const search = (sp.get("search") || "").trim().toLowerCase();
  const category = sp.get("category") || "";
  const severity = sp.get("severity") || "";
  const status = sp.get("status") || "";
  const verification = sp.get("verification") || "";
  const stationId = sp.get("stationId") || "";
  const page = Math.max(1, Number(sp.get("page") || "1"));
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || "20")));

  const [allIncidents, allRoutes, allAssignments, stations] = await Promise.all([
    db.listIncidents(),
    db.listRoutes(),
    db.listAssignments(),
    db.listStations(),
  ]);

  const stationMap = new Map(stations.map((s) => [s.id, s]));

  // Strict RBAC filtering
  let visible = allIncidents.filter((inc) => {
    if (ctx.user.role === "main_admin") return true;
    if (ctx.user.role === "citizen") return inc.reporter_id === ctx.user.id;
    if (isStationRole(ctx.user.role)) {
      return allRoutes.some(
        (r) =>
          r.incident_id === inc.id &&
          r.recipient_status !== "CANCELLED" &&
          ctx.stationIds.includes(r.station_id)
      );
    }
    if (ctx.user.role === "responder") {
      return allAssignments.some(
        (a) =>
          a.incident_id === inc.id &&
          a.responder_id === ctx.user.id &&
          a.assignment_status !== "CANCELLED"
      );
    }
    return false;
  });

  if (search) {
    visible = visible.filter(
      (i) =>
        i.incident_number.toLowerCase().includes(search) ||
        i.title.toLowerCase().includes(search) ||
        i.description.toLowerCase().includes(search) ||
        (i.location_description || "").toLowerCase().includes(search)
    );
  }
  if (category) visible = visible.filter((i) => i.category === category);
  if (severity) visible = visible.filter((i) => i.severity === severity);
  if (status) visible = visible.filter((i) => i.overall_status === status);
  if (verification) {
    visible = visible.filter((i) => i.verification_status === verification);
  }
  if (stationId) {
    visible = visible.filter((i) =>
      allRoutes.some(
        (r) =>
          r.incident_id === i.id &&
          r.station_id === stationId &&
          r.recipient_status !== "CANCELLED"
      )
    );
  }

  const total = visible.length;
  const start = (page - 1) * limit;
  const paged = visible.slice(start, start + limit).map((inc) => {
    const incRoutes = allRoutes
      .filter((r) => r.incident_id === inc.id && r.recipient_status !== "CANCELLED")
      .map((r) => ({
        ...r,
        station: stationMap.get(r.station_id),
      }));
    return {
      ...inc,
      routes: incRoutes,
    };
  });

  return NextResponse.json({
    incidents: paged,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  const settings = await db.getAdminSettings();
  if (!ctx && !settings.allow_guest_reporting) {
    return NextResponse.json(
      { error: "Guest reporting is currently disabled by administrator." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Idempotency protection against accidental double submission
    if (input.idempotency_key) {
      const existing = await db.getIncidentByIdempotencyKey(
        input.idempotency_key
      );
      if (existing) {
        const routes = await db.listRoutes({ incidentId: existing.id });
        return NextResponse.json({
          incident: existing,
          routes,
          trackingToken: signSosTrackingToken(existing.id),
          deduplicated: true,
        });
      }
    }

    const effectiveDescription =
      input.description.trim() ||
      input.voice_transcript?.trim() ||
      `Emergency report (${input.category.replace(/_/g, " ")}) — no written description provided; callback phone: ${input.contact_phone}.`;

    const derivedTitle =
      input.title ||
      (input.description.trim()
        ? `${input.category.replace(/_/g, " ")} — ${input.description.trim().slice(0, 64)}${input.description.trim().length > 64 ? "..." : ""}`
        : `${input.category.replace(/_/g, " ")} Emergency Report`);

    const imageParts =
      input.attachment_ids && input.attachment_ids.length > 0
        ? await loadAttachmentImageParts(input.attachment_ids)
        : [];

    // Resolve coordinates from submitted GPS first, else fall back to embedded photo EXIF GPS if present
    let resolvedLat = input.latitude ?? null;
    let resolvedLng = input.longitude ?? null;
    if ((resolvedLat === null || resolvedLng === null) && imageParts.length > 0) {
      const exif = extractExifGpsFromBase64(
        imageParts[0].base64Data,
        imageParts[0].mimeType
      );
      if (exif) {
        resolvedLat = exif.latitude;
        resolvedLng = exif.longitude;
      }
    }

    // Automatically resolve human-readable landmark/address from GPS when location_description is omitted
    let resolvedLocDesc = input.location_description?.trim() || null;
    if (!resolvedLocDesc && resolvedLat !== null && resolvedLng !== null) {
      const geo = await reverseGeocodeServer(
        resolvedLat,
        resolvedLng,
        input.original_language
      );
      resolvedLocDesc = geo.display_name;
    }

    // Step 1: Persist original incident immediately (never lost even if AI or routing fails)
    let incident = await db.createIncident({
      reporter_id: ctx?.user.id ?? null,
      title: derivedTitle,
      description: effectiveDescription,
      original_language: input.original_language,
      category: input.category,
      ai_suggested_category: null,
      severity: "UNKNOWN",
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
      latitude: resolvedLat,
      longitude: resolvedLng,
      location_description: resolvedLocDesc,
      voice_transcript: input.voice_transcript ?? null,
      contact_phone: input.contact_phone ?? ctx?.user.phone ?? null,
      overall_status: "SUBMITTED",
      assigned_to: null,
      idempotency_key: input.idempotency_key ?? null,
      is_anonymous: Boolean(
        input.is_anonymous && settings.allow_anonymous_reporting
      ),
      is_demo: Boolean(input.is_demo ?? isDemoMode()),
      resolved_at: null,
    });

    // Step 2: Link uploaded attachments
    if (input.attachment_ids && input.attachment_ids.length > 0) {
      await Promise.all(
        input.attachment_ids.map((attId) =>
          db.linkAttachmentToIncident(attId, incident.id)
        )
      );
    }

    await db.addIncidentUpdate({
      incident_id: incident.id,
      updated_by: ctx?.user.id ?? null,
      previous_status: null,
      new_status: "SUBMITTED",
      notes: ctx
        ? "Citizen report saved"
        : "Public citizen report saved (submitted without sign-in)",
    });

    if (ctx?.user.id) {
      await notifyUser({
        userId: ctx.user.id,
        incidentId: incident.id,
        title: `Report saved: ${incident.incident_number}`,
        message: "Your emergency report has been securely recorded.",
        type: "REPORT_SAVED",
      });
    }

    await notifyMainAdmins({
      incidentId: incident.id,
      title: `New incident submitted: ${incident.incident_number}`,
      message: `${incident.category} reported${incident.location_description ? ` at ${incident.location_description}` : ""}.`,
      type: "NEW_INCIDENT",
    });

    // Step 3: Run Gemini AI Analysis (single-image vision assessment when image-only, or multimodal full analysis)
    const allowDemoSim = Boolean(
      input.use_demo_ai_simulation || (isDemoMode() && input.is_demo)
    );

    if (imageParts.length > 0 && !input.description.trim() && !input.voice_transcript?.trim()) {
      const imgAi = await analyzeSingleImageWithGemini({
        image: imageParts[0],
        categoryHint: input.category,
        originalLanguage: input.original_language,
        allowDemoSimulation: allowDemoSim,
      });

      if (imgAi.ok && imgAi.result) {
        const ir = imgAi.result;
        incident =
          (await db.updateIncident(incident.id, {
            ai_suggested_category: ir.category,
            ai_suggested_severity: ir.severity,
            severity: ir.severity,
            ai_summary: ir.summary,
            reported_facts: [
              `Image incident check: ${ir.is_emergency_incident ? "Emergency/Incident detected" : "Unclear / Non-emergency"} (${ir.urgency_tier})`,
              ...ir.visible_observations,
            ],
            reported_risks: ir.reported_risks,
            recommended_actions: ir.recommended_actions,
            missing_information: ir.is_emergency_incident
              ? []
              : ["Written confirmation of emergency details"],
            ai_analysis_status: "COMPLETED",
            ai_error: null,
            ai_is_demo_mock: imgAi.isDemoMock,
            overall_status: "AI_ANALYZED",
          })) ?? incident;

        await db.addIncidentUpdate({
          incident_id: incident.id,
          updated_by: null,
          previous_status: "SUBMITTED",
          new_status: "AI_ANALYZED",
          notes: `Single-image AI classification: ${ir.urgency_tier} urgency (${ir.category})`,
        });
      } else {
        incident =
          (await db.updateIncident(incident.id, {
            ai_analysis_status: "FAILED",
            ai_error: imgAi.error ?? "AI image service unavailable",
          })) ?? incident;
      }
    } else {
      const aiResponse = await analyzeIncidentWithGemini({
        description: [effectiveDescription, input.voice_transcript]
          .filter(Boolean)
          .join("\n"),
        categoryHint: input.category,
        originalLanguage: input.original_language,
        locationDescription: input.location_description,
        images: imageParts,
        allowDemoSimulation: allowDemoSim,
      });

      if (aiResponse.ok && aiResponse.result) {
        const r = aiResponse.result;
        incident =
          (await db.updateIncident(incident.id, {
            ai_suggested_category: r.category,
            ai_suggested_severity: r.severity,
            severity: r.severity,
            ai_summary: r.summary,
            reported_facts: r.reported_facts,
            reported_risks: r.reported_risks,
            recommended_actions: r.recommended_actions,
            missing_information: r.missing_information,
            ai_analysis_status: "COMPLETED",
            ai_error: null,
            ai_is_demo_mock: aiResponse.isDemoMock,
            overall_status: "AI_ANALYZED",
          })) ?? incident;

        await db.addIncidentUpdate({
          incident_id: incident.id,
          updated_by: null,
          previous_status: "SUBMITTED",
          new_status: "AI_ANALYZED",
          notes: aiResponse.isDemoMock
            ? "Preliminary analysis completed (Demo Mode simulation)"
            : "Preliminary Gemini AI analysis completed",
        });

        if (ctx?.user.id) {
          await notifyUser({
            userId: ctx.user.id,
            incidentId: incident.id,
            title: `AI analysis completed: ${incident.incident_number}`,
            message: `Preliminary assessment: ${r.category} (${r.severity}). Awaiting human verification & station review.`,
            type: "AI_COMPLETED",
          });
        }
      } else {
        incident =
          (await db.updateIncident(incident.id, {
            ai_analysis_status: "FAILED",
            ai_error: aiResponse.error ?? "AI service unavailable",
          })) ?? incident;
      }
    }

    // Step 4: Duplicate detection (non-blocking)
    await detectDuplicateCandidates(incident);

    // Step 5: Execute Multi-Station Routing Engine
    const routingResult = await executeMultiStationRouting(incident.id, {
      actorId: ctx?.user.id ?? null,
    });

    const finalIncident =
      (await db.getIncidentById(incident.id)) ?? incident;
    const stations = await db.listStations();
    const stationMap = new Map(stations.map((s) => [s.id, s]));

    await db.addAuditLog({
      actor_id: ctx?.user.id ?? null,
      actor_name: ctx?.user.full_name ?? "Public Reporter (No Sign-In)",
      action: "INCIDENT_CREATED",
      entity_type: "incident",
      entity_id: finalIncident.id,
      details: {
        incident_number: finalIncident.incident_number,
        category: finalIncident.category,
        ai_status: finalIncident.ai_analysis_status,
        routes_created: routingResult.routes.length,
        authenticated: Boolean(ctx),
      },
    });

    return NextResponse.json(
      {
        incident: finalIncident,
        routes: routingResult.routes.map((r) => ({
          ...r,
          station: stationMap.get(r.station_id),
        })),
        locationMissing: routingResult.locationMissing,
        manualQueueReason: routingResult.manualQueueReason,
        trackingToken: signSosTrackingToken(finalIncident.id),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to submit incident",
      },
      { status: 500 }
    );
  }
}
