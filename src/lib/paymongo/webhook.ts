import crypto from "crypto";

export interface PayMongoWebhookVerificationInput {
  rawBody: string;
  signatureHeader: string | null;
  webhookSecret: string;
  toleranceSeconds?: number;
  nowSeconds?: number;
}

export interface PayMongoEventPayload {
  id: string;
  type: string;
  checkoutSessionId: string | null;
  paymentIntentId: string | null;
  paymentMethodType: "QRPH" | "GCASH" | "MAYA" | "CARD_PHP";
  consolidationId: string | null;
  amountPhpCents: number | null;
  currency: string;
}

/**
 * Verifies a PayMongo webhook signature header (`Paymongo-Signature: t=...,te=...,li=...`)
 * using HMAC-SHA256 over `${timestamp}.${rawBody}` with constant-time comparison.
 */
export function verifyPayMongoWebhookSignature(
  input: PayMongoWebhookVerificationInput,
): { valid: boolean; reason?: string } {
  const { rawBody, signatureHeader, webhookSecret, toleranceSeconds = 300 } = input;
  if (!webhookSecret) {
    return { valid: false, reason: "Missing PAYMONGO_WEBHOOK_SECRET" };
  }
  if (!signatureHeader) {
    return { valid: false, reason: "Missing Paymongo-Signature header" };
  }

  const parts = Object.fromEntries(
    signatureHeader
      .split(",")
      .map((pair) => pair.trim().split("="))
      .filter((kv): kv is [string, string] => kv.length === 2 && Boolean(kv[0]) && Boolean(kv[1])),
  );

  const timestamp = parts.t;
  const testSig = parts.te;
  const liveSig = parts.li;
  const candidateSig = liveSig ?? testSig;

  if (!timestamp || !candidateSig) {
    return { valid: false, reason: "Malformed Paymongo-Signature header" };
  }

  const parsedTs = Number(timestamp);
  if (!Number.isFinite(parsedTs)) {
    return { valid: false, reason: "Invalid timestamp in Paymongo-Signature" };
  }

  const nowSec = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - parsedTs) > toleranceSeconds) {
    return { valid: false, reason: "Webhook timestamp outside tolerance window" };
  }

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "hex");
  const candidateBuf = Buffer.from(candidateSig, "hex");

  if (expectedBuf.length !== candidateBuf.length) {
    return { valid: false, reason: "Signature length mismatch" };
  }

  if (!crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
    return { valid: false, reason: "HMAC signature verification failed" };
  }

  return { valid: true };
}

export function extractPayMongoEventPayload(
  rawJson: unknown,
): PayMongoEventPayload {
  const root = (rawJson ?? {}) as Record<string, unknown>;
  const data = (root.data ?? {}) as Record<string, unknown>;
  const attrs = (data.attributes ?? {}) as Record<string, unknown>;
  const resource = (attrs.data ?? {}) as Record<string, unknown>;
  const resAttrs = (resource.attributes ?? {}) as Record<string, unknown>;
  const metadata = (resAttrs.metadata ?? {}) as Record<string, unknown>;

  const eventType = typeof attrs.type === "string" ? attrs.type : "unknown";
  const rawMethod =
    typeof resAttrs.payment_method_used === "string"
      ? resAttrs.payment_method_used.toLowerCase()
      : "";

  const paymentMethodType: PayMongoEventPayload["paymentMethodType"] =
    rawMethod.includes("gcash")
      ? "GCASH"
      : rawMethod.includes("paymaya") || rawMethod.includes("maya")
        ? "MAYA"
        : rawMethod.includes("card")
          ? "CARD_PHP"
          : "QRPH";

  const amountVal =
    typeof resAttrs.amount === "number"
      ? resAttrs.amount
      : typeof resAttrs.total_amount === "number"
        ? resAttrs.total_amount
        : null;

  return {
    id: typeof data.id === "string" ? data.id : `pm_evt_${Date.now()}`,
    type: eventType,
    checkoutSessionId: typeof resource.id === "string" ? resource.id : null,
    paymentIntentId:
      typeof resAttrs.payment_intent_id === "string"
        ? resAttrs.payment_intent_id
        : null,
    paymentMethodType,
    consolidationId:
      typeof metadata.consolidationId === "string"
        ? metadata.consolidationId
        : null,
    amountPhpCents: amountVal,
    currency:
      typeof resAttrs.currency === "string"
        ? resAttrs.currency.toUpperCase()
        : "PHP",
  };
}

export function processVerifiedPayMongoWebhook(
  payload: PayMongoEventPayload,
  deps: {
    hasProcessedEvent: (eventId: string) => boolean;
    recordEvent: (entry: {
      eventId: string;
      provider: "PAYMONGO";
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
      amountPhpCents: number | null;
      paymentMethodType: PayMongoEventPayload["paymentMethodType"];
      eventId: string;
    }) => void;
  },
): {
  status: "PROCESSED" | "DUPLICATE_IGNORED" | "IGNORED";
  eventId: string;
  eventType: string;
  summary: string;
} {
  if (deps.hasProcessedEvent(payload.id)) {
    const summary = `Duplicate PayMongo event ${payload.id} ignored idempotently`;
    deps.recordEvent({
      eventId: payload.id,
      provider: "PAYMONGO",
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

  if (
    payload.type === "checkout_session.payment.paid" ||
    payload.type === "payment.paid"
  ) {
    if (!payload.consolidationId) {
      const summary = `PayMongo event ${payload.id} missing consolidationId metadata`;
      deps.recordEvent({
        eventId: payload.id,
        provider: "PAYMONGO",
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
      amountPhpCents: payload.amountPhpCents,
      paymentMethodType: payload.paymentMethodType,
      eventId: payload.id,
    });

    const summary = `Settled ${payload.consolidationId} via PayMongo ${payload.paymentMethodType}`;
    deps.recordEvent({
      eventId: payload.id,
      provider: "PAYMONGO",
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

  const summary = `Ignored unhandled PayMongo event ${payload.type}`;
  deps.recordEvent({
    eventId: payload.id,
    provider: "PAYMONGO",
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

/**
 * Generates an EMVCo-style QRPh display payload string for simulated demo QR codes.
 */
export function buildDemoQrPhPayload(input: {
  brandName: string;
  referenceCode: string;
  amountPhpCents: number;
}): string {
  const amountPhp = (input.amountPhpCents / 100).toFixed(2);
  return `00020101021227420010ph.ppmi.p2m0111QRPHDEMO0010308MP${input.referenceCode.slice(-6)}520459995303608540${amountPhp.length}${amountPhp}5802PH59${String(input.brandName.length).padStart(2, "0")}${input.brandName}6006Manila62140510${input.referenceCode}6304DEMO`;
}
