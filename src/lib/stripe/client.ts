import Stripe from "stripe";

let cachedClient: Stripe | null = null;

export function getStripeClient(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = new Stripe(secretKey, {
      typescript: true,
    });
  }

  return cachedClient;
}
