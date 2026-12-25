import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { getPublicSystemStatus } from "@/lib/supabase/config";

export async function GET() {
  const ctx = await getAuthContext();
  return NextResponse.json({
    user: ctx?.user ?? null,
    stationIds: ctx?.stationIds ?? [],
    stationRoles: ctx?.stationRoles ?? {},
    systemStatus: getPublicSystemStatus(),
  });
}
