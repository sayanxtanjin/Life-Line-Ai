import { NextRequest, NextResponse } from "next/server";
import { resetPasswordWithToken } from "@/lib/auth/session";
import { resetPasswordSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await resetPasswordWithToken(
      parsed.data.token,
      parsed.data.password
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Unable to reset password" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Password has been reset successfully.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Password reset failed" },
      { status: 500 }
    );
  }
}
