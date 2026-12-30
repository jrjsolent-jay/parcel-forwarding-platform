import crypto from "crypto";
import { describe, expect, it, vi } from "vitest";
import {
  extractPayMongoEventPayload,
  processVerifiedPayMongoWebhook,
  verifyPayMongoWebhookSignature,
} from "@/lib/paymongo/webhook";

describe("PayMongo QRPh webhook signature verification & idempotency", () => {
  const secret = "whsk_test_paymongo_secret_12345";
  const nowSeconds = 1_767_000_000;
  const sampleBody = JSON.stringify({
    data: {
      id: "evt_pm_9991",
      attributes: {
        type: "checkout_session.payment.paid",
        data: {
          id: "cs_pm_abc",
          attributes: {
            payment_intent_id: "pi_pm_xyz",
            payment_method_used: "qrph",
            amount: 345600,
            currency: "PHP",
            metadata: { consolidationId: "con-412" },
          },
        },
      },
    },
  });

  function sign(body: string, ts: number, key: string): string {
    const hmac = crypto
      .createHmac("sha256", key)
      .update(`${ts}.${body}`, "utf8")
      .digest("hex");
    return `t=${ts},te=${hmac},li=`;
  }

  it("verifies valid Paymongo-Signature HMAC-SHA256 headers", () => {
    const header = sign(sampleBody, nowSeconds, secret);
    const res = verifyPayMongoWebhookSignature({
      rawBody: sampleBody,
      signatureHeader: header,
      webhookSecret: secret,
      nowSeconds,
    });
    expect(res.valid).toBe(true);
  });

  it("rejects tampered bodies, wrong secrets, and stale timestamps", () => {
    const header = sign(sampleBody, nowSeconds, secret);
    expect(
      verifyPayMongoWebhookSignature({
        rawBody: sampleBody + " ",
        signatureHeader: header,
        webhookSecret: secret,
        nowSeconds,
      }).valid,
    ).toBe(false);

    expect(
      verifyPayMongoWebhookSignature({
        rawBody: sampleBody,
        signatureHeader: header,
        webhookSecret: "wrong_secret",
        nowSeconds,
      }).valid,
    ).toBe(false);

    expect(
      verifyPayMongoWebhookSignature({
        rawBody: sampleBody,
        signatureHeader: header,
        webhookSecret: secret,
        nowSeconds: nowSeconds + 600,
      }).valid,
    ).toBe(false);
  });

  it("ignores duplicate PayMongo event deliveries idempotently", () => {
    const processed = new Set<string>();
    const markPaid = vi.fn();
    const record = vi.fn((e: { eventId: string; status: string }) => {
      if (e.status === "PROCESSED") processed.add(e.eventId);
    });

    const payload = extractPayMongoEventPayload(JSON.parse(sampleBody));
    expect(payload.paymentMethodType).toBe("QRPH");
    expect(payload.amountPhpCents).toBe(345600);

    const first = processVerifiedPayMongoWebhook(payload, {
      hasProcessedEvent: (id) => processed.has(id),
      recordEvent: record,
      markConsolidationPaid: markPaid,
    });
    expect(first.status).toBe("PROCESSED");
    expect(markPaid).toHaveBeenCalledTimes(1);

    const second = processVerifiedPayMongoWebhook(payload, {
      hasProcessedEvent: (id) => processed.has(id),
      recordEvent: record,
      markConsolidationPaid: markPaid,
    });
    expect(second.status).toBe("DUPLICATE_IGNORED");
    expect(markPaid).toHaveBeenCalledTimes(1);
  });
});
