import Stripe from "stripe";

export interface WebhookEventPayload {
  id: string;
  type: string;
  checkoutSessionId: string | null;
  paymentIntentId: string | null;
  consolidationId: string | null;
  amountCents: number | null;
  currency: string | null;
}

export interface WebhookProcessResult {
  status: "PROCESSED" | "DUPLICATE_IGNORED" | "IGNORED";
  eventId: string;
  eventType: string;
  summary: string;
}

export interface WebhookIdempotencyDeps {
  hasProcessedEvent: (eventId: string) => boolean;
  recordEvent: (entry: {
    eventId: string;
    eventType: string;
    status: "PROCESSED" | "DUPLICATE_IGNORED" | "FAILED";
    paymentIntentId: string | null;
    checkoutSessionId: string | null;
    summary: string;
  }) => void;
  markConsolidationPaid: (params: {
    consolidationId: string;
    checkoutSessionId: string | null;
    paymentIntentId: string | null;
    amountCents: number | null;
    eventId: string;
  }) => void;
  markPaymentFailed?: (params: {
    paymentIntentId: string | null;
    eventId: string;
  }) => void;
}

/**
 * Verifies a Stripe webhook signature against the raw request body using
 * stripe.webhooks.constructEvent. Always throws on missing/invalid signature.
 */
export function verifyStripeWebhookEvent(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  stripeInstance: Pick<Stripe, "webhooks"> = new Stripe("sk_test_verifier_only"),
): Stripe.Event {
  if (!signatureHeader) {
    throw new Error("Missing stripe-signature header");
  }
  if (!webhookSecret) {
    throw new Error("Missing STRIPE_WEBHOOK_SECRET");
  }
  return stripeInstance.webhooks.constructEvent(
    rawBody,
    signatureHeader,
    webhookSecret,
  );
}

/**
 * Extracts normalized payment fields from a verified Stripe Event.
 */
export function extractWebhookPayload(event: Stripe.Event): WebhookEventPayload {
  const obj = event.data.object as unknown as Record<string, unknown>;
  const metadata = (obj.metadata ?? {}) as Record<string, unknown>;

  if (event.type === "checkout.session.completed") {
    return {
      id: event.id,
      type: event.type,
      checkoutSessionId: typeof obj.id === "string" ? obj.id : null,
      paymentIntentId:
        typeof obj.payment_intent === "string" ? obj.payment_intent : null,
      consolidationId:
        typeof metadata.consolidationId === "string"
          ? metadata.consolidationId
          : null,
      amountCents: typeof obj.amount_total === "number" ? obj.amount_total : null,
      currency:
        typeof obj.currency === "string" ? obj.currency.toUpperCase() : "USD",
    };
  }

  if (
    event.type === "payment_intent.succeeded" ||
    event.type === "payment_intent.payment_failed"
  ) {
    return {
      id: event.id,
      type: event.type,
      checkoutSessionId: null,
      paymentIntentId: typeof obj.id === "string" ? obj.id : null,
      consolidationId:
        typeof metadata.consolidationId === "string"
          ? metadata.consolidationId
          : null,
      amountCents: typeof obj.amount === "number" ? obj.amount : null,
      currency:
        typeof obj.currency === "string" ? obj.currency.toUpperCase() : "USD",
    };
  }

  return {
    id: event.id,
    type: event.type,
    checkoutSessionId: null,
    paymentIntentId: null,
    consolidationId: null,
    amountCents: null,
    currency: null,
  };
}

/**
 * Idempotent Stripe webhook processor so duplicate retries never double-credit
 * or re-create shipments.
 */
export function processVerifiedStripeWebhook(
  payload: WebhookEventPayload,
  deps: WebhookIdempotencyDeps,
): WebhookProcessResult {
  if (deps.hasProcessedEvent(payload.id)) {
    const summary = `Duplicate Stripe event ${payload.id} ignored idempotently`;
    deps.recordEvent({
      eventId: payload.id,
      eventType: payload.type,
      status: "DUPLICATE_IGNORED",
      paymentIntentId: payload.paymentIntentId,
      checkoutSessionId: payload.checkoutSessionId,
      summary,
    });
    return {
      status: "DUPLICATE_IGNORED",
      eventId: payload.id,
      eventType: payload.type,
      summary,
    };
  }

  if (payload.type === "checkout.session.completed") {
    if (!payload.consolidationId) {
      const summary = `Event ${payload.id} missing consolidationId metadata`;
      deps.recordEvent({
        eventId: payload.id,
        eventType: payload.type,
        status: "FAILED",
        paymentIntentId: payload.paymentIntentId,
        checkoutSessionId: payload.checkoutSessionId,
        summary,
      });
      return {
        status: "IGNORED",
        eventId: payload.id,
        eventType: payload.type,
        summary,
      };
    }

    deps.markConsolidationPaid({
      consolidationId: payload.consolidationId,
      checkoutSessionId: payload.checkoutSessionId,
      paymentIntentId: payload.paymentIntentId,
      amountCents: payload.amountCents,
      eventId: payload.id,
    });

    const summary = `Settled consolidation ${payload.consolidationId} via checkout.session.completed`;
    deps.recordEvent({
      eventId: payload.id,
      eventType: payload.type,
      status: "PROCESSED",
      paymentIntentId: payload.paymentIntentId,
      checkoutSessionId: payload.checkoutSessionId,
      summary,
    });

    return {
      status: "PROCESSED",
      eventId: payload.id,
      eventType: payload.type,
      summary,
    };
  }

  if (payload.type === "payment_intent.payment_failed") {
    deps.markPaymentFailed?.({
      paymentIntentId: payload.paymentIntentId,
      eventId: payload.id,
    });
    const summary = `Recorded failed payment intent ${payload.paymentIntentId ?? "unknown"}`;
    deps.recordEvent({
      eventId: payload.id,
      eventType: payload.type,
      status: "PROCESSED",
      paymentIntentId: payload.paymentIntentId,
      checkoutSessionId: payload.checkoutSessionId,
      summary,
    });
    return {
      status: "PROCESSED",
      eventId: payload.id,
      eventType: payload.type,
      summary,
    };
  }

  const summary = `Ignored unhandled event type ${payload.type}`;
  deps.recordEvent({
    eventId: payload.id,
    eventType: payload.type,
    status: "PROCESSED",
    paymentIntentId: payload.paymentIntentId,
    checkoutSessionId: payload.checkoutSessionId,
    summary,
  });

  return {
    status: "IGNORED",
    eventId: payload.id,
    eventType: payload.type,
    summary,
  };
}
