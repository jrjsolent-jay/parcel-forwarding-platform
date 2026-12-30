import { NextResponse } from "next/server";
import {
  findPromoVoucher,
  getActiveSessionContext,
  getBrandSettings,
  getConsolidationById,
  getDemoStore,
  getRateConfig,
  settleConsolidationPayment,
} from "@/lib/data/store";
import { calculateFreightQuote } from "@/lib/domain/pricing";
import { createPayMongoCheckoutSession } from "@/lib/paymongo/client";
import { buildDemoQrPhPayload } from "@/lib/paymongo/webhook";
import { getStripeClient } from "@/lib/stripe/client";
import { checkoutRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const session = await getActiveSessionContext();
  const body = await request.json().catch(() => null);
  const parsed = checkoutRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid consolidationId and payment provider are required." },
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

  const brand = getBrandSettings();
  const rateConfig = getRateConfig();
  const declaredValueCents = consolidation.customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );
  const promoVoucher = findPromoVoucher(
    parsed.data.promoCode ?? consolidation.promoCode,
  );

  // Recompute authoritative integer-cent amount server-side before checkout
  const authoritativeQuote = calculateFreightQuote({
    actualWeightLbs:
      consolidation.masterActualWeightLbs ??
      consolidation.masterChargeableWeightLbs,
    overrideChargeableWeightLbs: consolidation.masterChargeableWeightLbs,
    freightMethod: consolidation.freightMethod,
    destinationRegion: consolidation.destinationRegion,
    rateConfig,
    declaredValueCents,
    includeInsurance: consolidation.insuranceOption,
    includeRepack: consolidation.repackOption,
    includeShoeboxRemoval: consolidation.removeShoeboxesOption,
    overdueStorageCents: consolidation.overdueStorageCents,
    promoVoucher,
    phpMarkupPercent: brand.usdToPhpMarkupPercent,
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const description = `${brand.brandName} Freight — ${consolidation.referenceCode} (${consolidation.freightMethod === "AIR_EXPRESS" ? "Air Express" : "Sea Cargo"} · ${consolidation.masterChargeableWeightLbs} lbs)`;

  // --------------------------------------------------------------------------
  // PAYMONGO (PHP: QRPh, GCash, Maya, Local PH Cards)
  // --------------------------------------------------------------------------
  if (parsed.data.provider === "PAYMONGO") {
    const methodType = parsed.data.paymentMethodType ?? "QRPH";
    const liveSession = await createPayMongoCheckoutSession({
      amountPhpCents: authoritativeQuote.totalPhpCents,
      description,
      referenceCode: consolidation.referenceCode,
      consolidationId: consolidation.id,
      suiteId: consolidation.suiteId,
      successUrl: `${appUrl}/dashboard/shipments?checkout=success&provider=paymongo&ref=${encodeURIComponent(consolidation.referenceCode)}`,
      cancelUrl: `${appUrl}/dashboard/consolidate?checkout=cancelled`,
    }).catch(() => null);

    if (liveSession) {
      return NextResponse.json({
        mode: "PAYMONGO",
        checkoutUrl: liveSession.checkoutUrl,
        sessionId: liveSession.sessionId,
        amountCents: authoritativeQuote.totalCents,
        amountPhpCents: authoritativeQuote.totalPhpCents,
      });
    }

    // If user hasn't clicked "Confirm QRPh Payment" yet, return interactive modal payload
    if (!parsed.data.simulateConfirm) {
      const qrPayload = buildDemoQrPhPayload({
        brandName: brand.brandName,
        referenceCode: consolidation.referenceCode,
        amountPhpCents: authoritativeQuote.totalPhpCents,
      });
      return NextResponse.json({
        mode: "PAYMONGO_DEMO_MODAL",
        paymentMethodType: methodType,
        qrPayload,
        referenceCode: consolidation.referenceCode,
        amountCents: authoritativeQuote.totalCents,
        amountPhpCents: authoritativeQuote.totalPhpCents,
        effectivePhpPerUsd: authoritativeQuote.effectivePhpPerUsd,
      });
    }

    const simulatedSessionId = `cs_pm_demo_${Date.now()}`;
    const simulatedIntentId = `pi_pm_demo_${Date.now()}`;
    const settled = settleConsolidationPayment({
      consolidationId: consolidation.id,
      checkoutSessionId: simulatedSessionId,
      paymentIntentId: simulatedIntentId,
      mode: "DEMO",
      provider: "PAYMONGO",
      paymentMethodType: methodType,
      amountCents: authoritativeQuote.totalCents,
      amountPhpCents: authoritativeQuote.totalPhpCents,
      currency: "PHP",
    });

    getDemoStore().webhookEvents.unshift({
      eventId: `pm_evt_demo_${Date.now()}`,
      provider: "PAYMONGO",
      eventType: "checkout_session.payment.paid",
      status: "PROCESSED",
      paymentIntentId: simulatedIntentId,
      checkoutSessionId: simulatedSessionId,
      summary: `Demo ${methodType} settled ${consolidation.referenceCode} (₱${(authoritativeQuote.totalPhpCents / 100).toFixed(2)}) -> ${settled.shipment.airwaybillOrBlNumber}`,
      receivedAt: new Date().toISOString(),
      processedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      mode: "DEMO_SIMULATED",
      provider: "PAYMONGO",
      amountCents: authoritativeQuote.totalCents,
      amountPhpCents: authoritativeQuote.totalPhpCents,
      shipment: settled.shipment,
      payment: settled.payment,
      redirectUrl: `/dashboard/shipments?checkout=demo_success&awb=${encodeURIComponent(settled.shipment.airwaybillOrBlNumber)}&receipt=${encodeURIComponent(settled.payment.id)}`,
    });
  }

  // --------------------------------------------------------------------------
  // STRIPE (USD Card Checkout)
  // --------------------------------------------------------------------------
  const stripe = getStripeClient();
  if (stripe) {
    const stripeSession = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: authoritativeQuote.totalCents,
            product_data: {
              name: `${brand.brandName} Freight — ${consolidation.referenceCode}`,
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

  // Instant simulated Stripe checkout fallback when STRIPE_SECRET_KEY is absent
  const simulatedSessionId = `cs_demo_${Date.now()}`;
  const simulatedIntentId = `pi_demo_${Date.now()}`;
  const settled = settleConsolidationPayment({
    consolidationId: consolidation.id,
    checkoutSessionId: simulatedSessionId,
    paymentIntentId: simulatedIntentId,
    mode: "DEMO",
    provider: "STRIPE",
    paymentMethodType: "CARD_USD",
    amountCents: authoritativeQuote.totalCents,
    amountPhpCents: authoritativeQuote.totalPhpCents,
    currency: "USD",
  });

  getDemoStore().webhookEvents.unshift({
    eventId: `evt_demo_${Date.now()}`,
    provider: "STRIPE",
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
    provider: "STRIPE",
    amountCents: authoritativeQuote.totalCents,
    shipment: settled.shipment,
    payment: settled.payment,
    redirectUrl: `/dashboard/shipments?checkout=demo_success&awb=${encodeURIComponent(settled.shipment.airwaybillOrBlNumber)}&receipt=${encodeURIComponent(settled.payment.id)}`,
  });
}
