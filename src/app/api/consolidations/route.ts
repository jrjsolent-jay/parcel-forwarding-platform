import { NextResponse } from "next/server";
import {
  createConsolidationRequest,
  getActiveSessionContext,
  listConsolidations,
} from "@/lib/data/store";
import { createConsolidationSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  const consolidations =
    session.role === "customer"
      ? listConsolidations(session.userId)
      : listConsolidations();
  return NextResponse.json({ consolidations });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = createConsolidationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid consolidation request", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const consolidation = createConsolidationRequest({
      customerId: session.userId,
      suiteId: session.suiteId,
      ...parsed.data,
    });
    return NextResponse.json({ consolidation }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create consolidation",
      },
      { status: 400 },
    );
  }
}
