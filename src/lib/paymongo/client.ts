import "server-only";

export interface PayMongoConfig {
  secretKey: string | null;
  publicKey: string | null;
  webhookSecret: string | null;
  isConfigured: boolean;
}

export function getPayMongoConfig(): PayMongoConfig {
  const secretKey = process.env.PAYMONGO_SECRET_KEY?.trim() || null;
  const publicKey = process.env.NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY?.trim() || null;
  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET?.trim() || null;
  return {
    secretKey,
    publicKey,
    webhookSecret,
    isConfigured: Boolean(secretKey),
  };
}

export interface CreatePayMongoCheckoutInput {
  amountPhpCents: number;
  description: string;
  referenceCode: string;
  consolidationId: string;
  suiteId: string;
  successUrl: string;
  cancelUrl: string;
}

export async function createPayMongoCheckoutSession(
  input: CreatePayMongoCheckoutInput,
): Promise<{ checkoutUrl: string; sessionId: string; paymentIntentId: string | null } | null> {
  const config = getPayMongoConfig();
  if (!config.secretKey) {
    return null;
  }

  const basicAuth = Buffer.from(`${config.secretKey}:`).toString("base64");
  const response = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data: {
        attributes: {
          send_email_receipt: true,
          show_description: true,
          show_line_items: true,
          description: input.description,
          reference_number: input.referenceCode,
          payment_method_types: ["qrph", "gcash", "paymaya", "card"],
          line_items: [
            {
              currency: "PHP",
              amount: Math.max(100, Math.round(input.amountPhpCents)),
              name: input.description,
              quantity: 1,
            },
          ],
          metadata: {
            consolidationId: input.consolidationId,
            suiteId: input.suiteId,
            referenceCode: input.referenceCode,
          },
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
        },
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown PayMongo error");
    throw new Error(`PayMongo Checkout Session failed (${response.status}): ${errText}`);
  }

  const json = (await response.json()) as {
    data?: {
      id?: string;
      attributes?: {
        checkout_url?: string;
        payment_intent?: { id?: string };
      };
    };
  };

  const sessionId = json.data?.id;
  const checkoutUrl = json.data?.attributes?.checkout_url;
  if (!sessionId || !checkoutUrl) {
    throw new Error("PayMongo response missing checkout_url or session id");
  }

  return {
    sessionId,
    checkoutUrl,
    paymentIntentId: json.data?.attributes?.payment_intent?.id ?? null,
  };
}
