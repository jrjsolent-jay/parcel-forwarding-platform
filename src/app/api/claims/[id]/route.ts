import { NextResponse } from "next/server";
import { getActiveSessionContext, updateInsuranceClaim } from "@/lib/data/store";
import { claimUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getActiveSessionContext();
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden: admin role required to resolve claims." },
      { status: 403 },
    );
  }
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = claimUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid claim update" }, { status: 400 });
  }
  try {
    const claim = updateInsuranceClaim({
      id,
      status: parsed.data.status,
      approvedAmountUsd: parsed.data.approvedAmountUsd,
      adminResolutionNotes: parsed.data.adminResolutionNotes,
      actorId: session.userId,
    });
    return NextResponse.json({ claim });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update claim" },
      { status: 400 },
    );
  }
}
