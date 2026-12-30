import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  getRateConfig,
  updateRateConfig,
} from "@/lib/data/store";
import { rateConfigUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  return NextResponse.json({ rateConfig: getRateConfig() });
}

export async function PUT(request: Request) {
  const session = await getActiveSessionContext();
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Only admins can modify freight rate tables." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = rateConfigUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid rate configuration", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = updateRateConfig(parsed.data, session.userId, session.role);
  return NextResponse.json({ rateConfig: updated });
}
