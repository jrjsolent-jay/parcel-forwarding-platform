import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  getBrandSettings,
  updateBrandSettings,
} from "@/lib/data/store";
import { brandSettingsSchema } from "@/lib/validation/schemas";

export async function GET() {
  return NextResponse.json({ brand: getBrandSettings() });
}

export async function PATCH(request: Request) {
  const session = await getActiveSessionContext();
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: admin role required to update brand settings." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = brandSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid brand settings payload", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const current = getBrandSettings();
  const updated = updateBrandSettings(
    {
      ...current,
      ...parsed.data,
      warehouse: {
        ...current.warehouse,
        ...parsed.data.warehouse,
      },
    },
    session.userId,
    session.role,
  );

  return NextResponse.json({ brand: updated });
}
