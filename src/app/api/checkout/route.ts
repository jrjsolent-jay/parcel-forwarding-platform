import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  getConsolidationById,
  getDemoStore,
  getRateConfig,
  settleConsolidationPayment,
} from "@/lib/data/store";
import { calculateFreightQuote } from "@/lib/domain/pricing";
import { getStripeClient } from "@/lib/stripe/client";
import { checkoutRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = checkoutRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid consolidationId is required." },
      { status: 400 },
    );
  }

  const consolidation = getConsolidationById(parsed.data.consolidationId);
  if (!consolidation) {
    return NextResponse.json(
      { error: "Consolidation not found." },
      { status: 404 },
    );
  }

  if (
    session.role === "customer" &&
    consolidation.customerId !== session.userId
  ) {
    return NextResponse.json(
      { error: "Forbidden: cannot pay for another suite's consolidation." },
      { status: 403 },
    );
  }

  // Recompute authoritative integer-cent amount server-side before checkout
  const declaredValueCents = consolidation.customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );
  const authoritativeQuote = calculateFreightQuote({
    actualWeightLbs:
      consolidation.masterActualWeightLbs ??
      consolidation.masterChargeableWeightLbs,
    overrideChargeableWeightLbs: consolidation.masterChargeableWeightLbs,
    freightMethod: consolidation.freightMethod,
    destinationRegion: consolidation.destinationRegion,
    rateConfig: getRateConfig(),
    declaredValueCents,
    includeInsurance: consolidation.insuranceOption,
    includeRepack: consolidation.repackOption,
    includeShoeboxRemoval: consolidation.removeShoeboxesOption,
  });

  const stripe = getStripeClient();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (stripe) {
    const stripeSession = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: authoritativeQuote.totalCents,
            product_data: {
              name: `ManilaPort Freight — ${consolidation.referenceCode}`,
              description: `${consolidation.freightMethod === "AIR_EXPRESS" ? "Air Express" : "Sea Cargo"} to ${consolidation.destinationRegion === "METRO_MANILA" ? "Metro Manila" : "Provincial"} (${consolidation.masterChargeableWeightLbs} lbs chargeable)`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        consolidationId: consolidation.id,
        suiteId: consolidation.suiteId,
      },
      success_url: `${appUrl}/dashboard/shipments?checkout=success&ref=${encodeURIComponent(consolidation.referenceCode)}`,
      cancel_url: `${appUrl}/dashboard/consolidate?checkout=cancelled`,
    });

    return NextResponse.json({
      mode: "STRIPE",
      checkoutUrl: stripeSession.url,
      sessionId: stripeSession.id,
      amountCents: authoritativeQuote.totalCents,
    });
  }

  // Instant simulated checkout fallback when STRIPE_SECRET_KEY is absent
  const simulatedSessionId = `cs_demo_${Date.now()}`;
  const simulatedIntentId = `pi_demo_${Date.now()}`;
  const settled = settleConsolidationPayment({
    consolidationId: consolidation.id,
    checkoutSessionId: simulatedSessionId,
    paymentIntentId: simulatedIntentId,
    mode: "DEMO",
    amountCents: authoritativeQuote.totalCents,
  });

  getDemoStore().webhookEvents.unshift({
    eventId: `evt_demo_${Date.now()}`,
    eventType: "checkout.session.completed",
    status: "PROCESSED",
    paymentIntentId: simulatedIntentId,
    checkoutSessionId: simulatedSessionId,
    summary: `Demo checkout settled ${consolidation.referenceCode} ($${(authoritativeQuote.totalCents / 100).toFixed(2)} USD) -> ${settled.shipment.airwaybillOrBlNumber}`,
    receivedAt: new Date().toISOString(),
    processedAt: new Date().toISOString(),
  });

  return NextResponse.json({
    mode: "DEMO_SIMULATED",
    amountCents: authoritativeQuote.totalCents,
    shipment: settled.shipment,
    payment: settled.payment,
    redirectUrl: `/dashboard/shipments?checkout=demo_success&awb=${encodeURIComponent(settled.shipment.airwaybillOrBlNumber)}`,
  });
}
