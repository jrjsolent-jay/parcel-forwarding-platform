import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSessionContext, updateCustomerProfile } from "@/lib/data/store";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(24),
});

export async function GET() {
  const session = await getActiveSessionContext();
  return NextResponse.json({ profile: session.profile, isDemo: session.isDemo });
}

export async function PATCH(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid name and phone are required." },
      { status: 400 },
    );
  }
  const profile = updateCustomerProfile(session.userId, parsed.data);
  return NextResponse.json({ profile });
}
