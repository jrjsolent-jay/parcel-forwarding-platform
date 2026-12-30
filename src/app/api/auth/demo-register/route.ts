import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEMO_ROLE_COOKIE,
  DEMO_USER_COOKIE,
  isDemoMode,
  registerDemoCustomer,
} from "@/lib/data/store";

const registerSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(24),
});

export async function POST(request: Request) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { error: "Use Supabase Auth signup when Supabase env vars are configured." },
      { status: 409 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide valid full name, email, and Philippine mobile number." },
      { status: 400 },
    );
  }

  try {
    const profile = registerDemoCustomer(parsed.data);
    const res = NextResponse.json({ profile }, { status: 201 });
    res.cookies.set(DEMO_ROLE_COOKIE, "customer", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    res.cookies.set(DEMO_USER_COOKIE, profile.userId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 409 },
    );
  }
}
