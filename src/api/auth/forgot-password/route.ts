import { NextRequest, NextResponse } from "next/server";
import { createPasswordResetToken } from "@/lib/auth/session";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { isDemoMode } from "@/lib/supabase/config";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address" },
        { status: 400 }
      );
    }

    const res = await createPasswordResetToken(parsed.data.email);
    // Do not leak whether email exists in production; in local demo mode return demoToken for testing
    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email, password recovery instructions have been prepared.",
      ...(isDemoMode() && res?.token ? { demoResetToken: res.token } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed" },
      { status: 500 }
    );
  }
}
