import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  transitionBuyForMeRequest,
} from "@/lib/data/store";
import { buyForMeUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getActiveSessionContext();
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = buyForMeUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid status action", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Only staff/admin can send binding quotes, mark purchased/arrived, or override pricing
  if (
    (parsed.data.action === "SEND_QUOTE" ||
      parsed.data.action === "MARK_PURCHASED" ||
      parsed.data.action === "MARK_ARRIVED" ||
      parsed.data.unitPriceCents !== undefined ||
      parsed.data.usSalesTaxCents !== undefined ||
      parsed.data.domesticShippingCents !== undefined) &&
    session.role === "customer"
  ) {
    return NextResponse.json(
      { error: "Only admins or warehouse staff can fulfill concierge purchases." },
      { status: 403 },
    );
  }

  try {
    const updated = transitionBuyForMeRequest({
      id,
      action: parsed.data.action,
      unitPriceCents: parsed.data.unitPriceCents,
      usSalesTaxCents: parsed.data.usSalesTaxCents,
      domesticShippingCents: parsed.data.domesticShippingCents,
      adminNotes: parsed.data.adminNotes,
      merchantOrderNumber: parsed.data.merchantOrderNumber,
      incomingTrackingNumber: parsed.data.incomingTrackingNumber,
      actorId: session.userId,
      actorRole: session.role,
    });
    return NextResponse.json({ request: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Update failed" },
      { status: 400 },
    );
  }
}
