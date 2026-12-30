import { NextResponse } from "next/server";
import {
  advanceDispatchManifest,
  getActiveSessionContext,
} from "@/lib/data/store";
import { manifestAdvanceSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getActiveSessionContext();
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: admin role required." },
      { status: 403 },
    );
  }
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = manifestAdvanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid manifest milestone advance payload" },
      { status: 400 },
    );
  }
  try {
    const manifest = advanceDispatchManifest({
      id,
      nextStatus: parsed.data.nextStatus,
      lastMileCourier: parsed.data.lastMileCourier,
      lastMileTrackingPrefix: parsed.data.lastMileTrackingPrefix,
      note: parsed.data.note,
      actorId: session.userId,
    });
    return NextResponse.json({ manifest });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Advance failed" },
      { status: 400 },
    );
  }
}
