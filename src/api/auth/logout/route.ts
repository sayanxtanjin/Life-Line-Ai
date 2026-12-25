import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { isDemoMode, isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured() && !isDemoMode()) {
    const sb = await getSupabaseServerClient();
    if (sb) {
      await sb.auth.signOut();
    }
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
