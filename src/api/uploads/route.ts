import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getAuthContext } from "@/lib/auth/session";
import { signUploadToken } from "@/lib/auth/crypto";
import { db } from "@/lib/db/repository";
import { LOCAL_UPLOADS_DIR } from "@/lib/db/local-store";
import { isDemoMode, isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const incidentIdRaw = formData.get("incident_id");
    const incidentId =
      typeof incidentIdRaw === "string" && incidentIdRaw.length > 0
        ? incidentIdRaw
        : "00000000-0000-4000-8000-000000000000";

    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const fileName = "name" in file && typeof file.name === "string" && file.name ? file.name : "upload.jpg";

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file format. Allowed: JPEG, JPG, PNG, WebP." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const attachmentId = randomUUID();
    const ext = fileName.split(".").pop()?.toLowerCase() || "jpg";
    const safeFileName = `${attachmentId}.${ext}`;
    const storagePath = `${ctx?.user.id ?? "public"}/${safeFileName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    if (isSupabaseAdminConfigured() && !isDemoMode()) {
      const sb = getSupabaseAdminClient()!;
      const { error } = await sb.storage
        .from("incident-attachments")
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        return NextResponse.json(
          { error: `Storage upload failed: ${error.message}` },
          { status: 500 }
        );
      }
    } else {
      if (!existsSync(LOCAL_UPLOADS_DIR)) {
        mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
      }
      writeFileSync(join(/*turbopackIgnore: true*/ LOCAL_UPLOADS_DIR, safeFileName), buffer);
    }

    const record = await db.createAttachment({
      id: attachmentId,
      incident_id: incidentId,
      storage_path:
        isSupabaseAdminConfigured() && !isDemoMode()
          ? storagePath
          : safeFileName,
      filename: fileName,
      mime_type: file.type as
        | "image/jpeg"
        | "image/jpg"
        | "image/png"
        | "image/webp",
      file_size: file.size,
      uploaded_by: ctx?.user.id ?? null,
    });

    const uploadToken = signUploadToken(record.id);

    return NextResponse.json(
      {
        attachment: {
          ...record,
          upload_token: uploadToken,
          url: `/api/uploads/${record.id}?token=${encodeURIComponent(uploadToken)}`,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
