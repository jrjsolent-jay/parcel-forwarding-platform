import { NextResponse } from "next/server";
import {
  createInsuranceClaim,
  getActiveSessionContext,
  listInsuranceClaims,
} from "@/lib/data/store";
import { claimCreateSchema } from "@/lib/validation/schemas";

export async function GET() {
  const session = await getActiveSessionContext();
  const claims =
    session.role === "customer"
      ? listInsuranceClaims(session.userId)
      : listInsuranceClaims();
  return NextResponse.json({ claims });
}

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = claimCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid claim details", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    const claim = createInsuranceClaim({
      customerId: session.userId,
      suiteId: session.suiteId,
      shipmentId: parsed.data.shipmentId,
      reason: parsed.data.reason,
      claimedAmountUsd: parsed.data.claimedAmountUsd,
      description: parsed.data.description,
      evidencePhotoUrls: parsed.data.evidencePhotoUrls,
    });
    return NextResponse.json({ claim }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit claim" },
      { status: 400 },
    );
  }
}
