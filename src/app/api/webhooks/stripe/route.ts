import { NextResponse } from "next/server";
import { getDemoStore, settleConsolidationPayment } from "@/lib/data/store";
import { getStripeClient } from "@/lib/stripe/client";
import {
  extractWebhookPayload,
  processVerifiedStripeWebhook,
  verifyStripeWebhookEvent,
} from "@/lib/stripe/webhook";

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");

  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not configured on this server." },
      { status: 503 },
    );
  }

  // Verify signature using the raw request body
  const rawBody = await request.text();

  let event;
  try {
    event = verifyStripeWebhookEvent(
      rawBody,
      signature,
      webhookSecret,
      getStripeClient() ?? undefined,
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Webhook signature verification failed: ${error.message}`
            : "Invalid webhook signature",
      },
      { status: 400 },
    );
  }

  const store = getDemoStore();
  const payload = extractWebhookPayload(event);

  const result = processVerifiedStripeWebhook(payload, {
    hasProcessedEvent: (eventId) =>
      store.webhookEvents.some(
        (e) => e.eventId === eventId && e.status === "PROCESSED",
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
      amountCents,
    }) => {
      settleConsolidationPayment({
        consolidationId,
        checkoutSessionId: checkoutSessionId ?? `cs_${event.id}`,
        paymentIntentId: paymentIntentId ?? `pi_${event.id}`,
        mode: "LIVE",
        amountCents: amountCents ?? undefined,
      });
    },
  });

  return NextResponse.json({ received: true, ...result });
}
