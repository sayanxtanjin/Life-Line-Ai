import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { reverseGeocodeServer } from "@/lib/location/reverse-server";

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  lang: z.enum(["en", "bn"]).optional().default("en"),
});

export async function GET(req: NextRequest) {
  const parsed = querySchema.safeParse({
    lat: req.nextUrl.searchParams.get("lat"),
    lng: req.nextUrl.searchParams.get("lng"),
    lang: req.nextUrl.searchParams.get("lang") || "en",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid lat and lng query parameters are required." },
      { status: 400 }
    );
  }

  const result = await reverseGeocodeServer(
    parsed.data.lat,
    parsed.data.lng,
    parsed.data.lang
  );

  return NextResponse.json(result);
}
