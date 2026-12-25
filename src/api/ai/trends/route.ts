import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getAuthContext } from "@/lib/auth/session";
import { db } from "@/lib/db/repository";
import { isStationRole } from "@/lib/permissions/rbac";
import { isDemoMode } from "@/lib/supabase/config";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (ctx.user.role !== "main_admin" && !isStationRole(ctx.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const incidents = await db.listIncidents();
  const catCounts: Record<string, number> = {};
  const sevCounts: Record<string, number> = {};
  const locCounts: Record<string, number> = {};

  for (const inc of incidents) {
    catCounts[inc.category] = (catCounts[inc.category] || 0) + 1;
    sevCounts[inc.severity] = (sevCounts[inc.severity] || 0) + 1;
    const area = (inc.location_description || "Unspecified area").split(",")[0].trim();
    locCounts[area] = (locCounts[area] || 0) + 1;
  }

  const topCategory =
    Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A";
  const topArea =
    Object.entries(locCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A";

  const statsDigest = {
    total: incidents.length,
    categories: catCounts,
    severities: sevCounts,
    topAreas: Object.entries(locCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5),
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      isDemoMock: isDemoMode(),
      summary: `[DEMO TREND SUMMARY] Analyzed ${incidents.length} recorded incident(s). Most frequently reported category: ${topCategory.replace(/_/g, " ")}. Most active reported locality: ${topArea}. Note: Historical patterns reflect past submissions only and do not predict future incidents or substitute for field verification.`,
      statsDigest,
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const resp = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Summarize recurring historical emergency reporting patterns concisely (3-4 sentences) from these aggregate counts without making predictions or claiming certainty about future events: ${JSON.stringify(statsDigest)}`,
            },
          ],
        },
      ],
    });
    return NextResponse.json({
      isDemoMock: false,
      summary: resp.text?.trim() || "Trend digest generated.",
      statsDigest,
    });
  } catch {
    return NextResponse.json({
      isDemoMock: true,
      summary: `Analyzed ${incidents.length} incident(s); leading category is ${topCategory.replace(/_/g, " ")} near ${topArea}. Historical summary only — human review required.`,
      statsDigest,
    });
  }
}
