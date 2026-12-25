import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  registerCitizenAccount,
} from "@/lib/auth/session";
import { signSessionToken } from "@/lib/auth/crypto";
import { registerSchema } from "@/lib/validation/schemas";
import { getRoleDashboardPath } from "@/lib/permissions/rbac";
import { db } from "@/lib/db/repository";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await registerCitizenAccount({
      full_name: parsed.data.full_name,
      email: parsed.data.email,
      phone: parsed.data.phone || undefined,
      password: parsed.data.password,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await db.addAuditLog({
      actor_id: result.user.id,
      actor_name: result.user.full_name,
      action: "USER_REGISTERED",
      entity_type: "profile",
      entity_id: result.user.id,
      details: { role: result.user.role, email: result.user.email },
    });

    const token = signSessionToken(result.user.id);

    const res = NextResponse.json(
      {
        user: result.user,
        token,
        redirectTo: getRoleDashboardPath(result.user.role),
      },
      { status: 201 }
    );
    attachSessionCookie(res, result.user.id);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
