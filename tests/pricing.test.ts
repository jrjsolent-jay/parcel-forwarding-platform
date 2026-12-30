import { describe, expect, it } from "vitest";
import {
  calculateChargeableWeightLbs,
  calculateConsolidationSavings,
  calculateFreightQuote,
  calculateVolumetricWeightLbs,
  estimateRepackedMasterBox,
  usdCentsToPhpCents,
} from "@/lib/domain/pricing";
import type { FreightRateConfig } from "@/lib/domain/types";

const BASE_RATES: FreightRateConfig = {
  id: "default",
  phpPerUsd: 58.25,
  airMetroManilaPerLbCents: 799,
  airProvincialPerLbCents: 949,
  airMinChargeLbs: 1,
  airBaseHandlingCents: 850,
  airTransitDaysMm: "7–10 business days",
  airTransitDaysProv: "10–14 business days",
  seaMetroManilaPerLbCents: 249,
  seaProvincialPerLbCents: 329,
  seaMinChargeLbs: 10,
  seaBaseHandlingCents: 1450,
  seaTransitDaysMm: "45–55 calendar days",
  seaTransitDaysProv: "50–65 calendar days",
  repackFeeCents: 350,
  shoeboxRemovalFeeCents: 150,
  insuranceRateBps: 200,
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
    // Volumetric (5.06) > Actual (2.80)
    expect(calculateChargeableWeightLbs(2.8, 14, 10, 6)).toBe(5.06);
    // Actual (7.50) > Volumetric (2.89)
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
    // Original chargeable total = 13.82 lbs
    const savings = calculateConsolidationSavings(parcels, 7.6, 14, 11, 8);
    expect(savings.originalChargeableWeightLbs).toBe(13.82);
    // Master volumetric = (14 * 11 * 8) / 166 = 7.42 -> max(7.6, 7.42) = 7.6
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
    });

    // 5.06 lbs * 799 cents = 4043 cents + 850 + 350 + 150 + 400 (2% of $200) = 5793 cents
    expect(mm.billedWeightLbs).toBe(5.06);
    expect(mm.baseFreightCents).toBe(4043);
    expect(mm.insuranceCents).toBe(400);
    expect(mm.totalCents).toBe(5793);
    expect(Number.isInteger(mm.totalCents)).toBe(true);
    expect(mm.totalPhpCents).toBe(usdCentsToPhpCents(5793, 58.25));

    // Provincial costs more than Metro Manila for identical parcel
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
    });
    expect(sea.rawChargeableWeightLbs).toBe(4);
    expect(sea.billedWeightLbs).toBe(10);
    // 10 * 249 + 1450 = 3940 cents
    expect(sea.baseFreightCents).toBe(2490);
    expect(sea.totalCents).toBe(3940);
  });
});
