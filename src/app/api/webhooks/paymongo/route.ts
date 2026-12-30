import { NextResponse } from "next/server";
import { getDemoStore, settleConsolidationPayment } from "@/lib/data/store";
import {
  extractPayMongoEventPayload,
  processVerifiedPayMongoWebhook,
  verifyPayMongoWebhookSignature,
} from "@/lib/paymongo/webhook";

export async function POST(request: Request) {
  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET;
  const signature = request.headers.get("paymongo-signature");

  if (!webhookSecret) {
    return NextResponse.json(
      { error: "PAYMONGO_WEBHOOK_SECRET is not configured on this server." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const verification = verifyPayMongoWebhookSignature({
    rawBody,
    signatureHeader: signature,
    webhookSecret,
  });

  if (!verification.valid) {
    return NextResponse.json(
      { error: `PayMongo webhook signature invalid: ${verification.reason}` },
      { status: 400 },
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const store = getDemoStore();
  const payload = extractPayMongoEventPayload(parsedJson);

  const result = processVerifiedPayMongoWebhook(payload, {
    hasProcessedEvent: (eventId) =>
      store.webhookEvents.some(
        (e) =>
          e.eventId === eventId &&
          e.provider === "PAYMONGO" &&
          e.status === "PROCESSED",
      ),
    recordEvent: (entry) => {
      store.webhookEvents.unshift({
        ...entry,
        receivedAt: new Date().toISOString(),
        processedAt: new Date().toISOString(),
      });
    },
    markConsolidationPaid: ({
      consolidationId,
      checkoutSessionId,
      paymentIntentId,
      amountPhpCents,
      paymentMethodType,
    }) => {
      settleConsolidationPayment({
        consolidationId,
        checkoutSessionId: checkoutSessionId ?? `cs_pm_${payload.id}`,
        paymentIntentId: paymentIntentId ?? `pi_pm_${payload.id}`,
        mode: "LIVE",
        provider: "PAYMONGO",
        paymentMethodType,
        amountPhpCents: amountPhpCents ?? undefined,
        currency: "PHP",
      });
    },
  });

  return NextResponse.json({ received: true, ...result });
}
