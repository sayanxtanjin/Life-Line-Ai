import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { analyzeIncidentWithGemini } from "@/lib/gemini/analyze";
import { isDemoMode } from "@/lib/supabase/config";

async function handleAnalyze(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      incident_id?: string;
      use_demo_ai_simulation?: boolean;
    };
    if (!body.incident_id) {
      return NextResponse.json(
        { error: "incident_id is required" },
        { status: 400 }
      );
    }

    const incident = await db.getIncidentById(body.incident_id);
    if (!incident) {
      return NextResponse.json({ error: "Incident not found" }, { status: 404 });
    }
    if (
      ctx.user.role !== "main_admin" &&
      incident.reporter_id !== ctx.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await db.updateIncident(incident.id, { ai_analysis_status: "PROCESSING" });

    const aiResponse = await analyzeIncidentWithGemini({
      description: [incident.description, incident.voice_transcript]
        .filter(Boolean)
        .join("\n"),
      categoryHint: incident.category,
      originalLanguage: incident.original_language,
      locationDescription: incident.location_description,
      allowDemoSimulation: Boolean(
        body.use_demo_ai_simulation || (isDemoMode() && incident.is_demo)
      ),
    });

    if (!aiResponse.ok || !aiResponse.result) {
      const updated = await db.updateIncident(incident.id, {
        ai_analysis_status: "FAILED",
        ai_error: aiResponse.error ?? "AI analysis failed",
      });
      return NextResponse.json(
        { error: aiResponse.error, incident: updated },
        { status: 502 }
      );
    }

    const r = aiResponse.result;
    const updated = await db.updateIncident(incident.id, {
      ai_suggested_category: r.category,
      ai_suggested_severity: r.severity,
      severity:
        incident.verification_status === "VERIFIED"
          ? incident.severity
          : r.severity,
      ai_summary: r.summary,
      reported_facts: r.reported_facts,
      reported_risks: r.reported_risks,
      recommended_actions: r.recommended_actions,
      missing_information: r.missing_information,
      ai_analysis_status: "COMPLETED",
      ai_error: null,
      ai_is_demo_mock: aiResponse.isDemoMock,
    });

    return NextResponse.json({ incident: updated, analysis: r });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI analysis failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleAnalyze(req);
}
