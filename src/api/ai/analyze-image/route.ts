import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/session";
import { verifyUploadToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db/repository";
import { isDemoMode } from "@/lib/supabase/config";
import { incidentCategoryEnum } from "@/lib/validation/schemas";
import { loadAttachmentImageParts } from "@/lib/uploads/loader";
import { extractExifGpsFromBase64 } from "@/lib/uploads/exif-gps";
import { reverseGeocodeServer } from "@/lib/location/reverse-server";
import { analyzeSingleImageWithGemini } from "@/lib/gemini/analyze";

const analyzeImageRequestSchema = z.object({
  attachment_id: z.string().uuid(),
  upload_token: z.string().optional(),
  category_hint: incidentCategoryEnum.optional(),
  original_language: z.enum(["en", "bn"]).default("en"),
  use_demo_ai_simulation: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthContext();
    const body = await req.json();
    const parsed = analyzeImageRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid image analysis request" },
        { status: 400 }
      );
    }

    const { attachment_id, upload_token, category_hint, original_language } =
      parsed.data;
    const attachment = await db.getAttachmentById(attachment_id);
    if (!attachment) {
      return NextResponse.json(
        { error: "Uploaded image not found" },
        { status: 404 }
      );
    }

    // Verify either uploader owns the attachment, admin, or valid preview upload token
    const tokenOk = upload_token
      ? verifyUploadToken(upload_token, attachment_id)
      : false;
    const ownerOk =
      ctx &&
      (ctx.user.role === "main_admin" || attachment.uploaded_by === ctx.user.id);
    if (!tokenOk && !ownerOk) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parts = await loadAttachmentImageParts([attachment_id]);
    if (parts.length === 0) {
      return NextResponse.json(
        { error: "Unable to read uploaded image bytes" },
        { status: 500 }
      );
    }

    const aiResponse = await analyzeSingleImageWithGemini({
      image: parts[0],
      categoryHint: category_hint,
      originalLanguage: original_language,
      allowDemoSimulation: Boolean(
        parsed.data.use_demo_ai_simulation ?? isDemoMode()
      ),
    });

    if (!aiResponse.ok || !aiResponse.result) {
      return NextResponse.json(
        {
          error:
            aiResponse.error ||
            "Image AI analysis unavailable. You can still submit for manual review.",
        },
        { status: 502 }
      );
    }

    const exifGps = extractExifGpsFromBase64(
      parts[0].base64Data,
      parts[0].mimeType
    );
    const photoAddress = exifGps
      ? await reverseGeocodeServer(
          exifGps.latitude,
          exifGps.longitude,
          original_language
        )
      : null;

    return NextResponse.json({
      assessment: aiResponse.result,
      isDemoMock: aiResponse.isDemoMock,
      photo_gps: exifGps
        ? {
            latitude: exifGps.latitude,
            longitude: exifGps.longitude,
            address: photoAddress?.display_name || null,
            source: exifGps.source,
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Single-image AI analysis failed",
      },
      { status: 500 }
    );
  }
}
