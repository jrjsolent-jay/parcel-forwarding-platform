import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  updateParcelServiceRequest,
} from "@/lib/data/store";
import { parcelRequestUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getActiveSessionContext();
  if (session.role === "customer") {
    return NextResponse.json(
      { error: "Forbidden: warehouse or admin role required." },
      { status: 403 },
    );
  }
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = parcelRequestUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status update" }, { status: 400 });
  }
  try {
    const updated = updateParcelServiceRequest({
      id,
      status: parsed.data.status,
      resolutionNotes: parsed.data.resolutionNotes,
      actorId: session.userId,
      actorRole: session.role,
    });
    return NextResponse.json({ request: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 },
    );
  }
}
