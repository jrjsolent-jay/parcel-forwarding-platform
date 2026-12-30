import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  packConsolidationAndMarkReady,
} from "@/lib/data/store";
import { packConsolidationSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getActiveSessionContext();
  if (session.role !== "warehouse_staff" && session.role !== "admin") {
    return NextResponse.json(
      { error: "Only warehouse staff or admins can complete packing." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = packConsolidationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid master carton dimensions", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const consolidation = packConsolidationAndMarkReady({
      consolidationId: id,
      ...parsed.data,
      actorId: session.userId,
      actorRole: session.role,
    });
    return NextResponse.json({ consolidation });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Packing update failed" },
      { status: 400 },
    );
  }
}
