import { NextResponse } from "next/server";
import { DEMO_ROLE_COOKIE, isDemoMode } from "@/lib/data/store";
import { userRoleSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { error: "Role switching is disabled outside Demo Mode." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = userRoleSchema.safeParse(body?.role);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid role. Expected customer, warehouse_staff, or admin." },
      { status: 400 },
    );
  }

  const response = NextResponse.json({ role: parsed.data, mode: "DEMO" });
  response.cookies.set(DEMO_ROLE_COOKIE, parsed.data, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
