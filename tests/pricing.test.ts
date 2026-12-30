import { describe, expect, it } from "vitest";
import {
  assessPhCustomsDeMinimis,
  calculateChargeableWeightLbs,
  calculateConsolidationSavings,
  calculateFreightQuote,
  calculateOverdueStorageFees,
  calculatePromoDiscountCents,
  calculateVolumetricWeightLbs,
  estimateRepackedMasterBox,
  usdCentsToPhpCents,
} from "@/lib/domain/pricing";
import type { FreightRateConfig, PromoVoucher } from "@/lib/domain/types";

const BASE_RATES: FreightRateConfig = {
  id: "default",
  phpPerUsd: 58.25,
  airMetroManilaPerLbCents: 799,
  airProvincialPerLbCents: 949,
  airMinChargeLbs: 1,
  airBaseHandlingCents: 850,
  airTransitDaysMm: "7–10 business days",
  airTransitDaysProv: "10–14 business days",
  airUseVolumetric: true,
  airVolumetricDivisor: 166,
  seaMetroManilaPerLbCents: 249,
  seaProvincialPerLbCents: 329,
  seaMinChargeLbs: 10,
  seaBaseHandlingCents: 1450,
  seaTransitDaysMm: "45–55 calendar days",
  seaTransitDaysProv: "50–65 calendar days",
  seaUseVolumetric: true,
  seaVolumetricDivisor: 166,
  seaRatePerCbmCents: 26500,
  repackFeeCents: 350,
  shoeboxRemovalFeeCents: 150,
  insuranceRateBps: 200,
  overdueStoragePerDayCents: 100,
  bocDeMinimisPhp: 10000,
  bocDutyRateBps: 1500,
  bocVatRateBps: 1200,
  bocBrokerageFeeCents: 1500,
  currency: "USD",
  updatedAt: "2026-12-30T00:00:00.000Z",
};

describe("volumetric & chargeable weight calculations", () => {
  it("computes volumetric weight using L * W * H / 166 rounded to 2 decimals", () => {
    expect(calculateVolumetricWeightLbs(14, 10, 6)).toBe(5.06);
    expect(calculateVolumetricWeightLbs(16, 12, 5)).toBe(5.78);
    expect(calculateVolumetricWeightLbs(0, 10, 5)).toBe(0);
  });

  it("selects max(actual, volumetric) as chargeable weight", () => {
    expect(calculateChargeableWeightLbs(2.8, 14, 10, 6)).toBe(5.06);
    expect(calculateChargeableWeightLbs(7.5, 10, 8, 6)).toBe(7.5);
  });
});

describe("multi-parcel consolidation repack savings", () => {
  it("computes exact saved lbs and percentage after repacking into master carton", () => {
    const parcels = [
      { actualWeightLbs: 2.8, chargeableWeightLbs: 5.06 },
      { actualWeightLbs: 3.9, chargeableWeightLbs: 5.78 },
      { actualWeightLbs: 2.1, chargeableWeightLbs: 2.98 },
    ];
    const savings = calculateConsolidationSavings(parcels, 7.6, 14, 11, 8);
    expect(savings.originalChargeableWeightLbs).toBe(13.82);
    expect(savings.masterVolumetricWeightLbs).toBe(7.42);
    expect(savings.masterChargeableWeightLbs).toBe(7.6);
    expect(savings.savedWeightLbs).toBe(6.22);
    expect(savings.savedPercent).toBe(45);
  });

  it("estimates higher savings when both repack and shoebox removal are enabled", () => {
    const parcels = [
      {
        actualWeightLbs: 2.8,
        lengthIn: 14,
        widthIn: 10,
        heightIn: 6,
        chargeableWeightLbs: 5.06,
      },
      {
        actualWeightLbs: 3.9,
        lengthIn: 16,
        widthIn: 12,
        heightIn: 5,
        chargeableWeightLbs: 5.78,
      },
    ];
    const withoutOptions = estimateRepackedMasterBox(parcels, false, false);
    const withOptions = estimateRepackedMasterBox(parcels, true, true);
    expect(withoutOptions.savedWeightLbs).toBe(0);
    expect(withOptions.savedWeightLbs).toBeGreaterThan(0);
    expect(withOptions.estimatedChargeableWeightLbs).toBeLessThan(
      withoutOptions.estimatedChargeableWeightLbs,
    );
  });
});

describe("Air Express vs Sea Cargo integer-cent pricing", () => {
  it("computes Metro Manila vs Provincial Air Express totals as exact integers", () => {
    const mm = calculateFreightQuote({
      actualWeightLbs: 2.8,
      lengthIn: 14,
      widthIn: 10,
      heightIn: 6,
      freightMethod: "AIR_EXPRESS",
      destinationRegion: "METRO_MANILA",
      rateConfig: BASE_RATES,
      declaredValueCents: 20000,
      includeInsurance: true,
      includeRepack: true,
      includeShoeboxRemoval: true,
      phpMarkupPercent: 0,
    });

    const prov = calculateFreightQuote({
      actualWeightLbs: 2.8,
      lengthIn: 14,
      widthIn: 10,
      heightIn: 6,
      freightMethod: "AIR_EXPRESS",
      destinationRegion: "PROVINCIAL",
      rateConfig: BASE_RATES,
      declaredValueCents: 20000,
      includeInsurance: true,
      includeRepack: true,
      includeShoeboxRemoval: true,
      phpMarkupPercent: 0,
    });

    expect(mm.billedWeightLbs).toBe(5.06);
    expect(mm.baseFreightCents).toBe(4043);
    expect(mm.insuranceCents).toBe(400);
    expect(mm.totalCents).toBe(5793);
    expect(Number.isInteger(mm.totalCents)).toBe(true);
    expect(mm.totalPhpCents).toBe(usdCentsToPhpCents(5793, 58.25));
    expect(prov.totalCents).toBeGreaterThan(mm.totalCents);
    expect(prov.transitDays).toBe("10–14 business days");
  });

  it("enforces Sea Cargo minimum chargeable weight floor (10 lbs)", () => {
    const sea = calculateFreightQuote({
      actualWeightLbs: 4,
      lengthIn: 10,
      widthIn: 8,
      heightIn: 6,
      freightMethod: "SEA_CARGO",
      destinationRegion: "METRO_MANILA",
      rateConfig: BASE_RATES,
      phpMarkupPercent: 0,
    });
    expect(sea.rawChargeableWeightLbs).toBe(4);
    expect(sea.billedWeightLbs).toBe(10);
    expect(sea.baseFreightCents).toBe(2490);
    expect(sea.totalCents).toBe(3940);
  });
});

describe("PH BOC PHP 10,000 De Minimis customs duty engine", () => {
  it("exempts shipments at or below PHP 10,000 FOB value", () => {
    const under = assessPhCustomsDeMinimis({
      declaredValueUsdCents: 15000, // $150 * 58 = ₱8,700
      phpPerUsd: 58,
      deMinimisPhp: 10000,
    });
    expect(under.exceedsDeMinimis).toBe(false);
    expect(under.totalEstimatedDutiesAndFeesCents).toBe(0);
  });

  it("flags shipments exceeding PHP 10,000 and computes duty + 12% VAT + brokerage", () => {
    const over = assessPhCustomsDeMinimis({
      declaredValueUsdCents: 20000, // $200 * 58 = ₱11,600
      phpPerUsd: 58,
      deMinimisPhp: 10000,
      dutyRateBps: 1500,
      vatRateBps: 1200,
      brokerageFeeCents: 1500,
    });
    expect(over.exceedsDeMinimis).toBe(true);
    expect(over.estimatedDutyCents).toBe(3000); // 15% of $200 = $30
    expect(over.estimatedVatCents).toBe(2760); // 12% of $230 = $27.60
    expect(over.brokerageFeeCents).toBe(1500); // $15
    expect(over.totalEstimatedDutiesAndFeesCents).toBe(7260);
  });
});

describe("overdue storage fees (beyond 30 free days) & promo vouchers", () => {
  it("accrues exact daily storage fees past free window", () => {
    const nowMs = Date.parse("2026-12-30T00:00:00.000Z");
    const result = calculateOverdueStorageFees(
      [
        { freeStorageExpiresAt: "2026-12-25T00:00:00.000Z" }, // 5 days overdue
        { freeStorageExpiresAt: "2027-01-10T00:00:00.000Z" }, // not overdue
      ],
      100,
      nowMs,
    );
    expect(result.overdueDays).toBe(5);
    expect(result.parcelsOverdueCount).toBe(1);
    expect(result.overdueFeeCents).toBe(500);
  });

  it("validates promo vouchers with caps, method checks, and min order", () => {
    const airVoucher: PromoVoucher = {
      code: "AIR10",
      description: "10% off Air",
      discountType: "PERCENT_BPS",
      discountValue: 1000,
      minOrderCents: 4000,
      maxDiscountCents: 1500,
      validMethods: ["AIR_EXPRESS"],
      active: true,
      usesCount: 0,
      maxUses: 100,
      expiresAt: "2027-06-01T00:00:00.000Z",
    };

    const ok = calculatePromoDiscountCents({
      voucher: airVoucher,
      subtotalCents: 8000,
      freightMethod: "AIR_EXPRESS",
      nowMs: Date.parse("2026-12-30T00:00:00.000Z"),
    });
    expect(ok.appliedCode).toBe("AIR10");
    expect(ok.discountCents).toBe(800);

    const capped = calculatePromoDiscountCents({
      voucher: airVoucher,
      subtotalCents: 25000,
      freightMethod: "AIR_EXPRESS",
      nowMs: Date.parse("2026-12-30T00:00:00.000Z"),
    });
    expect(capped.discountCents).toBe(1500);

    const wrongMode = calculatePromoDiscountCents({
      voucher: airVoucher,
      subtotalCents: 8000,
      freightMethod: "SEA_CARGO",
      nowMs: Date.parse("2026-12-30T00:00:00.000Z"),
    });
    expect(wrongMode.appliedCode).toBeNull();
    expect(wrongMode.discountCents).toBe(0);
  });
});
