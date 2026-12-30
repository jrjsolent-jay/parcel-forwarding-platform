import { NextResponse } from "next/server";
import {
  createParcelServiceRequest,
  getActiveSessionContext,
  listParcelRequests,
} from "@/lib/data/store";
import { parcelRequestCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  const requests =
    session.role === "customer"
      ? listParcelRequests(session.userId)
      : listParcelRequests();
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = parcelRequestCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid parcel service request", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const req = createParcelServiceRequest({
      parcelId: parsed.data.parcelId,
      customerId: session.userId,
      suiteId: session.suiteId,
      type: parsed.data.type,
      instructions: parsed.data.instructions,
      returnLabelUrl: parsed.data.returnLabelUrl,
    });
    return NextResponse.json({ request: req }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create request" },
      { status: 400 },
    );
  }
}
