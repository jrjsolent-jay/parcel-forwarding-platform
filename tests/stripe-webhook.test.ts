import Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import {
  extractWebhookPayload,
  processVerifiedStripeWebhook,
  verifyStripeWebhookEvent,
} from "@/lib/stripe/webhook";

const TEST_SECRET = "whsec_test_manilaport_unit_secret";
const stripe = new Stripe("sk_test_mock_key_only");

function signEvent(eventBody: Record<string, unknown>, secret = TEST_SECRET) {
  const rawBody = JSON.stringify(eventBody);
  const signature = stripe.webhooks.generateTestHeaderString({
    payload: rawBody,
    secret,
  });
  return { rawBody, signature };
}

describe("Stripe webhook signature verification & idempotency", () => {
  it("accepts a validly signed checkout.session.completed webhook", () => {
    const { rawBody, signature } = signEvent({
      id: "evt_unit_valid_001",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_001",
          payment_intent: "pi_test_001",
          amount_total: 6514,
          currency: "usd",
          metadata: { consolidationId: "con-412" },
        },
      },
    });

    const verified = verifyStripeWebhookEvent(
      rawBody,
      signature,
      TEST_SECRET,
      stripe,
    );
    expect(verified.id).toBe("evt_unit_valid_001");
    expect(verified.type).toBe("checkout.session.completed");
  });

  it("rejects missing or tampered webhook signatures", () => {
    const { rawBody, signature } = signEvent({
      id: "evt_unit_bad_001",
      object: "event",
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_bad" } },
    });

    expect(() =>
      verifyStripeWebhookEvent(rawBody, null, TEST_SECRET, stripe),
    ).toThrow(/Missing stripe-signature/i);

    const tamperedBody = rawBody.replace("cs_test_bad", "cs_test_hacked");
    expect(() =>
      verifyStripeWebhookEvent(tamperedBody, signature, TEST_SECRET, stripe),
    ).toThrow();
  });

  it("processes a verified event once and ignores duplicate retries idempotently", () => {
    const processedIds = new Set<string>();
    const logs: string[] = [];
    const markPaid = vi.fn(() => {
      processedIds.add("evt_unit_idem_001");
    });

    const { rawBody, signature } = signEvent({
      id: "evt_unit_idem_001",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_idem",
          payment_intent: "pi_test_idem",
          amount_total: 8192,
          currency: "usd",
          metadata: { consolidationId: "con-412" },
        },
      },
    });

    const event = verifyStripeWebhookEvent(
      rawBody,
      signature,
      TEST_SECRET,
      stripe,
    );
    const payload = extractWebhookPayload(event);

    const deps = {
      hasProcessedEvent: (id: string) => processedIds.has(id),
      recordEvent: (entry: { status: string }) => logs.push(entry.status),
      markConsolidationPaid: markPaid,
    };

    const first = processVerifiedStripeWebhook(payload, deps);
    const second = processVerifiedStripeWebhook(payload, deps);

    expect(first.status).toBe("PROCESSED");
    expect(second.status).toBe("DUPLICATE_IGNORED");
    expect(markPaid).toHaveBeenCalledTimes(1);
    expect(logs).toEqual(["PROCESSED", "DUPLICATE_IGNORED"]);
  });

  it("records failure safely when checkout.session.completed lacks consolidationId", () => {
    const markPaid = vi.fn();
    const recordEvent = vi.fn();

    const result = processVerifiedStripeWebhook(
      {
        id: "evt_missing_meta",
        type: "checkout.session.completed",
        checkoutSessionId: "cs_123",
        paymentIntentId: "pi_123",
        consolidationId: null,
        amountCents: 1000,
        currency: "USD",
      },
      {
        hasProcessedEvent: () => false,
        recordEvent,
        markConsolidationPaid: markPaid,
      },
    );

    expect(result.status).toBe("IGNORED");
    expect(markPaid).not.toHaveBeenCalled();
    expect(recordEvent).toHaveBeenCalledWith(
      expect.objectContaining({ status: "FAILED" }),
    );
  });
});
