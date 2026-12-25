import { describe, expect, it } from "vitest";
import {
  geminiAnalysisSchema,
  singleImageAssessmentSchema,
} from "@/lib/validation/schemas";
import {
  analyzeIncidentWithGemini,
  analyzeSingleImageWithGemini,
  mapSeverityToUrgencyTier,
} from "@/lib/gemini/analyze";
import { computeTextSimilarity } from "@/lib/duplicate-detection/detector";
import { extractExifGpsFromBase64 } from "@/lib/uploads/exif-gps";

describe("Gemini AI Engine & Schema Validation", () => {
  it("preserves UNKNOWN severity without converting to LOW", () => {
    const parsed = geminiAnalysisSchema.safeParse({
      category: "OTHER",
      severity: "UNKNOWN",
      summary: "Insufficient information provided.",
      reported_facts: ["Citizen submitted brief text"],
      reported_risks: [],
      recommended_actions: ["Request clarification"],
      missing_information: ["Location and nature of hazard"],
      language: "English",
      requires_human_review: true,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.severity).toBe("UNKNOWN");
    }
  });

  it("rejects invalid AI output payloads missing required fields", () => {
    const parsed = geminiAnalysisSchema.safeParse({
      category: "FIRE",
      severity: "INVALID_LEVEL",
    });
    expect(parsed.success).toBe(false);
  });

  it("returns explicit error when GEMINI_API_KEY is absent and demo simulation is disabled", async () => {
    const orig = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const res = await analyzeIncidentWithGemini({
      description: "Smoke reported near warehouse",
      categoryHint: "FIRE",
      originalLanguage: "en",
      allowDemoSimulation: false,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain("GEMINI_API_KEY");
    if (orig) process.env.GEMINI_API_KEY = orig;
  });

  it("processes Bangla and English descriptions when Demo Simulation is explicitly enabled", async () => {
    const orig = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const res = await analyzeIncidentWithGemini({
      description: "মতিঝিল এলাকায় বহুতল ভবনে আগুন ও ধোঁয়া দেখা যাচ্ছে",
      categoryHint: "FIRE",
      originalLanguage: "bn",
      allowDemoSimulation: true,
    });
    expect(res.ok).toBe(true);
    expect(res.isDemoMock).toBe(true);
    expect(res.result?.category).toBe("FIRE");
    expect(res.result?.language).toBe("Bangla");
    expect(res.result?.requires_human_review).toBe(true);
    if (orig) process.env.GEMINI_API_KEY = orig;
  });

  it("computes duplicate text similarity accurately", () => {
    const simHigh = computeTextSimilarity(
      "Commercial building fire near Motijheel circle 3rd floor",
      "3rd floor commercial building fire at Motijheel circle"
    );
    const simLow = computeTextSimilarity(
      "Commercial building fire near Motijheel",
      "Flooding in Uttara Sector 7"
    );
    expect(simHigh).toBeGreaterThan(0.5);
    expect(simLow).toBeLessThan(0.2);
  });

  it("validates single-image AI assessment schema for Normal, Medium, and Critical tiers", async () => {
    expect(mapSeverityToUrgencyTier("LOW")).toBe("NORMAL");
    expect(mapSeverityToUrgencyTier("MEDIUM")).toBe("MEDIUM");
    expect(mapSeverityToUrgencyTier("CRITICAL")).toBe("CRITICAL");

    const valid = singleImageAssessmentSchema.safeParse({
      is_emergency_incident: true,
      category: "FIRE",
      urgency_tier: "CRITICAL",
      severity: "CRITICAL",
      summary: "Visible active fire and heavy smoke.",
      visible_observations: ["Flames and dense smoke visible"],
      reported_risks: ["Rapid spread"],
      recommended_actions: ["Evacuate"],
      requires_human_review: true,
    });
    expect(valid.success).toBe(true);

    const orig = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const fireImg = await analyzeSingleImageWithGemini({
      image: {
        filename: "fire-building.png",
        mimeType: "image/png",
        base64Data: "AAAA",
      },
      originalLanguage: "en",
      allowDemoSimulation: true,
    });
    expect(fireImg.ok).toBe(true);
    expect(fireImg.result?.is_emergency_incident).toBe(true);
    expect(fireImg.result?.urgency_tier).toBe("CRITICAL");

    const floodImg = await analyzeSingleImageWithGemini({
      image: {
        filename: "flood-street.png",
        mimeType: "image/png",
        base64Data: "AAAA",
      },
      originalLanguage: "en",
      allowDemoSimulation: true,
    });
    expect(floodImg.result?.urgency_tier).toBe("MEDIUM");

    const normalImg = await analyzeSingleImageWithGemini({
      image: {
        filename: "normal-minor-issue.png",
        mimeType: "image/png",
        base64Data: "AAAA",
      },
      originalLanguage: "en",
      allowDemoSimulation: true,
    });
    expect(normalImg.result?.urgency_tier).toBe("NORMAL");

    if (orig) process.env.GEMINI_API_KEY = orig;
  });

  it("extracts EXIF GPS coordinates from JPEG metadata and ignores PNGs safely", () => {
    expect(extractExifGpsFromBase64("AAAA", "image/png")).toBeNull();

    // Build minimal little-endian JPEG APP1 EXIF with GPS IFD (23.75 N, 90.40 E)
    const tiff = Buffer.alloc(128, 0);
    tiff.write("II", 0, "ascii");
    tiff.writeUInt16LE(42, 2);
    tiff.writeUInt32LE(8, 4); // IFD0 offset
    tiff.writeUInt16LE(1, 8); // 1 tag in IFD0
    tiff.writeUInt16LE(0x8825, 10); // GPSInfoIFDPointer
    tiff.writeUInt16LE(4, 12); // LONG
    tiff.writeUInt32LE(1, 14);
    tiff.writeUInt32LE(26, 18); // GPS IFD at offset 26
    tiff.writeUInt16LE(4, 26); // 4 GPS tags
    // Tag 1: GPSLatitudeRef = 'N'
    tiff.writeUInt16LE(0x0001, 28);
    tiff.write("N", 36, "ascii");
    // Tag 2: GPSLatitude at offset 80 (23 deg, 45 min, 0 sec = 23.75)
    tiff.writeUInt16LE(0x0002, 40);
    tiff.writeUInt32LE(80, 48);
    // Tag 3: GPSLongitudeRef = 'E'
    tiff.writeUInt16LE(0x0003, 52);
    tiff.write("E", 60, "ascii");
    // Tag 4: GPSLongitude at offset 104 (90 deg, 24 min, 0 sec = 90.40)
    tiff.writeUInt16LE(0x0004, 64);
    tiff.writeUInt32LE(104, 72);
    // Rationals for lat (23/1, 45/1, 0/1)
    tiff.writeUInt32LE(23, 80); tiff.writeUInt32LE(1, 84);
    tiff.writeUInt32LE(45, 88); tiff.writeUInt32LE(1, 92);
    tiff.writeUInt32LE(0, 96); tiff.writeUInt32LE(1, 100);
    // Rationals for lng (90/1, 24/1, 0/1)
    tiff.writeUInt32LE(90, 104); tiff.writeUInt32LE(1, 108);
    tiff.writeUInt32LE(24, 112); tiff.writeUInt32LE(1, 116);
    tiff.writeUInt32LE(0, 120); tiff.writeUInt32LE(1, 124);

    const header = Buffer.from("Exif\0\0", "ascii");
    const segLen = 2 + header.length + tiff.length;
    const app1 = Buffer.alloc(4 + header.length + tiff.length);
    app1[0] = 0xff; app1[1] = 0xe1;
    app1.writeUInt16BE(segLen, 2);
    header.copy(app1, 4);
    tiff.copy(app1, 4 + header.length);
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      app1,
      Buffer.from([0xff, 0xd9]),
    ]);

    const gps = extractExifGpsFromBase64(jpeg.toString("base64"), "image/jpeg");
    expect(gps).toEqual({
      latitude: 23.75,
      longitude: 90.4,
      source: "IMAGE_EXIF_GPS",
    });
  });
});
