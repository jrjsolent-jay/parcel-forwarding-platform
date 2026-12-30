import { NextResponse } from "next/server";
import { z } from "zod";
import { findPromoVoucher } from "@/lib/data/store";
import { calculatePromoDiscountCents } from "@/lib/domain/pricing";

const validateSchema = z.object({
  code: z.string().trim().min(2).max(32),
  subtotalCents: z.coerce.number().int().min(0),
  freightMethod: z.enum(["AIR_EXPRESS", "SEA_CARGO"]),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = validateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid voucher request" }, { status: 400 });
  }

  const voucher = findPromoVoucher(parsed.data.code);
  if (!voucher) {
    return NextResponse.json(
      { valid: false, discountCents: 0, message: "Promo code not found." },
      { status: 404 },
    );
  }

  const result = calculatePromoDiscountCents({
    voucher,
    subtotalCents: parsed.data.subtotalCents,
    freightMethod: parsed.data.freightMethod,
  });

  if (!result.appliedCode) {
    return NextResponse.json({
      valid: false,
      discountCents: 0,
      message: result.reason ?? "Promo code cannot be applied.",
    });
  }

  return NextResponse.json({
    valid: true,
    code: voucher.code,
    description: voucher.description,
    discountCents: result.discountCents,
  });
}
