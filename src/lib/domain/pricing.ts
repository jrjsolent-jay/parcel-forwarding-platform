import { DEFAULT_BRAND_CONFIG, getEffectivePhpPerUsd } from "@/config/brand";
import type {
  DestinationRegion,
  FreightMethod,
  FreightQuoteBreakdown,
  FreightRateConfig,
  OverdueStorageResult,
  PhCustomsAssessment,
  PromoVoucher,
  WarehouseParcel,
} from "./types";

export const VOLUMETRIC_DIVISOR = 166;
export const CUBIC_INCHES_PER_CBM = 61023.7441;

/**
 * Legacy export kept for compatibility; prefer reading brand settings via
 * `DEFAULT_BRAND_CONFIG.warehouse` or `getBrandSettings()` on the server.
 */
export const US_WAREHOUSE_ADDRESS = {
  recipientPrefix: DEFAULT_BRAND_CONFIG.warehouse.recipientPrefix,
  streetLine1: DEFAULT_BRAND_CONFIG.warehouse.streetLine1,
  city: DEFAULT_BRAND_CONFIG.warehouse.city,
  state: DEFAULT_BRAND_CONFIG.warehouse.state,
  postalCode: DEFAULT_BRAND_CONFIG.warehouse.postalCode,
  country: DEFAULT_BRAND_CONFIG.warehouse.country,
  phone: DEFAULT_BRAND_CONFIG.warehouse.phone,
} as const;

export function roundWeightLbs(value: number): number {
  return Math.round(value * 100) / 100;
}

export function roundCbm(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Computes volumetric weight in pounds using the configured divisor (default 166).
 */
export function calculateVolumetricWeightLbs(
  lengthIn: number,
  widthIn: number,
  heightIn: number,
  divisor: number = VOLUMETRIC_DIVISOR,
): number {
  if (lengthIn <= 0 || widthIn <= 0 || heightIn <= 0 || divisor <= 0) {
    return 0;
  }
  return roundWeightLbs((lengthIn * widthIn * heightIn) / divisor);
}

/**
 * Computes cubic meters (CBM) from inches for Sea Cargo volume comparison.
 */
export function calculateVolumeCbm(
  lengthIn: number,
  widthIn: number,
  heightIn: number,
): number {
  if (lengthIn <= 0 || widthIn <= 0 || heightIn <= 0) {
    return 0;
  }
  return roundCbm((lengthIn * widthIn * heightIn) / CUBIC_INCHES_PER_CBM);
}

/**
 * Returns the chargeable weight in pounds: max(actual_weight_lbs, volumetric_weight_lbs).
 */
export function calculateChargeableWeightLbs(
  actualWeightLbs: number,
  lengthIn: number,
  widthIn: number,
  heightIn: number,
  options?: { useVolumetric?: boolean; divisor?: number },
): number {
  const actual = actualWeightLbs > 0 ? roundWeightLbs(actualWeightLbs) : 0;
  const useVol = options?.useVolumetric ?? true;
  if (!useVol) {
    return actual;
  }
  const volumetric = calculateVolumetricWeightLbs(
    lengthIn,
    widthIn,
    heightIn,
    options?.divisor ?? VOLUMETRIC_DIVISOR,
  );
  return Math.max(actual, volumetric);
}

export interface ConsolidationSavingsResult {
  originalActualWeightLbs: number;
  originalChargeableWeightLbs: number;
  masterVolumetricWeightLbs: number;
  masterChargeableWeightLbs: number;
  savedWeightLbs: number;
  savedPercent: number;
}

/**
 * Calculates weight savings achieved by repacking multiple individual parcels
 * into a single master carton.
 */
export function calculateConsolidationSavings(
  parcels: Pick<
    WarehouseParcel,
    "actualWeightLbs" | "chargeableWeightLbs"
  >[],
  masterActualWeightLbs: number,
  masterLengthIn: number,
  masterWidthIn: number,
  masterHeightIn: number,
  divisor: number = VOLUMETRIC_DIVISOR,
): ConsolidationSavingsResult {
  const originalActualWeightLbs = roundWeightLbs(
    parcels.reduce((sum, p) => sum + p.actualWeightLbs, 0),
  );
  const originalChargeableWeightLbs = roundWeightLbs(
    parcels.reduce((sum, p) => sum + p.chargeableWeightLbs, 0),
  );

  const masterVolumetricWeightLbs = calculateVolumetricWeightLbs(
    masterLengthIn,
    masterWidthIn,
    masterHeightIn,
    divisor,
  );
  const masterChargeableWeightLbs = roundWeightLbs(
    Math.max(Math.max(0, masterActualWeightLbs), masterVolumetricWeightLbs),
  );

  const savedWeightLbs = roundWeightLbs(
    Math.max(0, originalChargeableWeightLbs - masterChargeableWeightLbs),
  );
  const savedPercent =
    originalChargeableWeightLbs > 0
      ? Math.round((savedWeightLbs / originalChargeableWeightLbs) * 1000) / 10
      : 0;

  return {
    originalActualWeightLbs,
    originalChargeableWeightLbs,
    masterVolumetricWeightLbs,
    masterChargeableWeightLbs,
    savedWeightLbs,
    savedPercent,
  };
}

/**
 * Estimates master carton weight/dimensions prior to warehouse packing so customers
 * can preview realistic repack & shoebox-removal savings in the Consolidation Builder.
 */
export function estimateRepackedMasterBox(
  parcels: Pick<
    WarehouseParcel,
    "actualWeightLbs" | "lengthIn" | "widthIn" | "heightIn" | "chargeableWeightLbs"
  >[],
  removeShoeboxes: boolean,
  repack: boolean,
): {
  estimatedActualWeightLbs: number;
  estimatedChargeableWeightLbs: number;
  estimatedVolumeCbm: number;
  savedWeightLbs: number;
  originalChargeableWeightLbs: number;
} {
  if (parcels.length === 0) {
    return {
      estimatedActualWeightLbs: 0,
      estimatedChargeableWeightLbs: 0,
      estimatedVolumeCbm: 0,
      savedWeightLbs: 0,
      originalChargeableWeightLbs: 0,
    };
  }

  const originalChargeableWeightLbs = roundWeightLbs(
    parcels.reduce((sum, p) => sum + p.chargeableWeightLbs, 0),
  );
  const totalActual = parcels.reduce((sum, p) => sum + p.actualWeightLbs, 0);
  const totalVolume = parcels.reduce(
    (sum, p) => sum + p.lengthIn * p.widthIn * p.heightIn,
    0,
  );

  let volumeFactor = 1.0;
  let weightFactor = 1.0;

  if (repack && parcels.length > 1) {
    volumeFactor *= 0.72;
    weightFactor *= 0.94;
  } else if (repack) {
    volumeFactor *= 0.85;
    weightFactor *= 0.97;
  }

  if (removeShoeboxes) {
    volumeFactor *= 0.84;
    weightFactor *= 0.93;
  }

  const estimatedActualWeightLbs = roundWeightLbs(totalActual * weightFactor);
  const estimatedVolumeIn3 = totalVolume * volumeFactor;
  const estimatedVolumeCbm = roundCbm(estimatedVolumeIn3 / CUBIC_INCHES_PER_CBM);
  const estimatedVolumetricWeightLbs = roundWeightLbs(
    estimatedVolumeIn3 / VOLUMETRIC_DIVISOR,
  );
  const estimatedChargeableWeightLbs = roundWeightLbs(
    Math.max(estimatedActualWeightLbs, estimatedVolumetricWeightLbs),
  );
  const savedWeightLbs = roundWeightLbs(
    Math.max(0, originalChargeableWeightLbs - estimatedChargeableWeightLbs),
  );

  return {
    estimatedActualWeightLbs,
    estimatedChargeableWeightLbs,
    estimatedVolumeCbm,
    savedWeightLbs,
    originalChargeableWeightLbs,
  };
}

export function usdCentsToPhpCents(usdCents: number, phpPerUsd: number): number {
  return Math.round(usdCents * phpPerUsd);
}

/**
 * Computes Philippine Bureau of Customs (BOC) PHP 10,000 De Minimis assessment.
 * Under CAO 02-2016, shipments with declared FOB value > PHP 10,000 are subject
 * to customs duty, 12% VAT (on landed dutiable base), and brokerage handling.
 */
export function assessPhCustomsDeMinimis(input: {
  declaredValueUsdCents: number;
  phpPerUsd: number;
  deMinimisPhp?: number;
  dutyRateBps?: number;
  vatRateBps?: number;
  brokerageFeeCents?: number;
}): PhCustomsAssessment {
  const deMinimisPhp = input.deMinimisPhp ?? 10000;
  const dutyRateBps = input.dutyRateBps ?? 1500; // 15% typical blended estimate
  const vatRateBps = input.vatRateBps ?? 1200; // 12% PH VAT
  const brokerageFeeCents = input.brokerageFeeCents ?? 1500; // $15 formal entry handling estimate

  const declaredValueUsdCents = Math.max(0, Math.round(input.declaredValueUsdCents));
  const declaredValuePhpCents = usdCentsToPhpCents(declaredValueUsdCents, input.phpPerUsd);
  const deMinimisThresholdPhpCents = Math.round(deMinimisPhp * 100);
  const exceedsDeMinimis = declaredValuePhpCents > deMinimisThresholdPhpCents;

  if (!exceedsDeMinimis) {
    return {
      declaredValueUsdCents,
      declaredValuePhpCents,
      deMinimisThresholdPhpCents,
      exceedsDeMinimis: false,
      estimatedDutyCents: 0,
      estimatedVatCents: 0,
      brokerageFeeCents: 0,
      totalEstimatedDutiesAndFeesCents: 0,
      totalEstimatedDutiesAndFeesPhpCents: 0,
      explanation: `Duty & VAT exempt under PH BOC De Minimis rule (<= PHP ${deMinimisPhp.toLocaleString("en-PH")}).`,
    };
  }

  const estimatedDutyCents = Math.round((declaredValueUsdCents * dutyRateBps) / 10000);
  const vatBaseCents = declaredValueUsdCents + estimatedDutyCents;
  const estimatedVatCents = Math.round((vatBaseCents * vatRateBps) / 10000);
  const totalEstimatedDutiesAndFeesCents =
    estimatedDutyCents + estimatedVatCents + brokerageFeeCents;
  const totalEstimatedDutiesAndFeesPhpCents = usdCentsToPhpCents(
    totalEstimatedDutiesAndFeesCents,
    input.phpPerUsd,
  );

  return {
    declaredValueUsdCents,
    declaredValuePhpCents,
    deMinimisThresholdPhpCents,
    exceedsDeMinimis: true,
    estimatedDutyCents,
    estimatedVatCents,
    brokerageFeeCents,
    totalEstimatedDutiesAndFeesCents,
    totalEstimatedDutiesAndFeesPhpCents,
    explanation: `Declared value exceeds PHP ${deMinimisPhp.toLocaleString("en-PH")} De Minimis threshold. Formal BOC entry applies: estimated ${(dutyRateBps / 100).toFixed(1)}% duty + ${(vatRateBps / 100).toFixed(1)}% VAT + brokerage fee. Split shipment into separate batches to stay tax-exempt.`,
  };
}

/**
 * Calculates overdue storage fees beyond the free storage window (default 30 days).
 */
export function calculateOverdueStorageFees(
  parcels: Pick<WarehouseParcel, "freeStorageExpiresAt">[],
  feePerDayCents: number = 100,
  nowMs: number = Date.now(),
): OverdueStorageResult {
  let overdueDays = 0;
  let parcelsOverdueCount = 0;

  for (const parcel of parcels) {
    const expiresMs = new Date(parcel.freeStorageExpiresAt).getTime();
    if (nowMs > expiresMs) {
      const daysPast = Math.ceil((nowMs - expiresMs) / (1000 * 60 * 60 * 24));
      if (daysPast > 0) {
        overdueDays += daysPast;
        parcelsOverdueCount += 1;
      }
    }
  }

  return {
    overdueDays,
    overdueFeeCents: overdueDays * Math.max(0, Math.round(feePerDayCents)),
    parcelsOverdueCount,
  };
}

/**
 * Validates and calculates a promo/referral voucher discount in integer cents.
 */
export function calculatePromoDiscountCents(input: {
  voucher: PromoVoucher | null | undefined;
  subtotalCents: number;
  freightMethod: FreightMethod;
  nowMs?: number;
}): { discountCents: number; appliedCode: string | null; reason?: string } {
  const { voucher, subtotalCents, freightMethod, nowMs = Date.now() } = input;
  if (!voucher) {
    return { discountCents: 0, appliedCode: null };
  }
  if (!voucher.active) {
    return { discountCents: 0, appliedCode: null, reason: "Voucher is inactive." };
  }
  if (voucher.expiresAt && new Date(voucher.expiresAt).getTime() < nowMs) {
    return { discountCents: 0, appliedCode: null, reason: "Voucher has expired." };
  }
  if (voucher.maxUses !== null && voucher.usesCount >= voucher.maxUses) {
    return { discountCents: 0, appliedCode: null, reason: "Voucher usage limit reached." };
  }
  if (
    voucher.validMethods !== "ALL" &&
    !voucher.validMethods.includes(freightMethod)
  ) {
    return {
      discountCents: 0,
      appliedCode: null,
      reason: `Voucher is only valid for ${voucher.validMethods.join(", ")}.`,
    };
  }
  if (subtotalCents < voucher.minOrderCents) {
    return {
      discountCents: 0,
      appliedCode: null,
      reason: `Minimum order of ${formatMoney(voucher.minOrderCents, "USD")} required.`,
    };
  }

  let rawDiscount =
    voucher.discountType === "FIXED_CENTS"
      ? voucher.discountValue
      : Math.round((subtotalCents * voucher.discountValue) / 10000);

  if (voucher.maxDiscountCents !== null) {
    rawDiscount = Math.min(rawDiscount, voucher.maxDiscountCents);
  }

  const discountCents = Math.max(0, Math.min(rawDiscount, subtotalCents));
  return { discountCents, appliedCode: voucher.code };
}

export interface FreightQuoteInput {
  actualWeightLbs: number;
  lengthIn?: number;
  widthIn?: number;
  heightIn?: number;
  overrideChargeableWeightLbs?: number;
  overrideVolumeCbm?: number;
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  rateConfig: FreightRateConfig;
  declaredValueCents?: number;
  includeInsurance?: boolean;
  includeRepack?: boolean;
  includeShoeboxRemoval?: boolean;
  overdueStorageCents?: number;
  promoVoucher?: PromoVoucher | null;
  phpMarkupPercent?: number;
  includeEstimatedDutiesInTotal?: boolean;
}

/**
 * Authoritative integer-cent pricing calculator for Air Express vs. Sea Cargo.
 * Always recompute on the server before creating Stripe or PayMongo checkouts.
 */
export function calculateFreightQuote(
  input: FreightQuoteInput,
): FreightQuoteBreakdown {
  const {
    actualWeightLbs,
    lengthIn = 0,
    widthIn = 0,
    heightIn = 0,
    overrideChargeableWeightLbs,
    overrideVolumeCbm,
    freightMethod,
    destinationRegion,
    rateConfig,
    declaredValueCents = 0,
    includeInsurance = false,
    includeRepack = false,
    includeShoeboxRemoval = false,
    overdueStorageCents = 0,
    promoVoucher = null,
    phpMarkupPercent = DEFAULT_BRAND_CONFIG.usdToPhpMarkupPercent,
    includeEstimatedDutiesInTotal = false,
  } = input;

  const isAir = freightMethod === "AIR_EXPRESS";
  const isMetro = destinationRegion === "METRO_MANILA";

  const useVolumetric = isAir
    ? rateConfig.airUseVolumetric
    : rateConfig.seaUseVolumetric;
  const divisor = isAir
    ? rateConfig.airVolumetricDivisor
    : rateConfig.seaVolumetricDivisor;

  const volumetricWeightLbs =
    lengthIn > 0 && widthIn > 0 && heightIn > 0
      ? calculateVolumetricWeightLbs(lengthIn, widthIn, heightIn, divisor)
      : 0;

  const volumeCbm =
    overrideVolumeCbm !== undefined
      ? roundCbm(Math.max(0, overrideVolumeCbm))
      : lengthIn > 0 && widthIn > 0 && heightIn > 0
        ? calculateVolumeCbm(lengthIn, widthIn, heightIn)
        : 0;

  const rawChargeableWeightLbs =
    overrideChargeableWeightLbs !== undefined
      ? roundWeightLbs(Math.max(0, overrideChargeableWeightLbs))
      : calculateChargeableWeightLbs(actualWeightLbs, lengthIn, widthIn, heightIn, {
          useVolumetric,
          divisor,
        });

  const minChargeLbs = isAir
    ? rateConfig.airMinChargeLbs
    : rateConfig.seaMinChargeLbs;
  const billedWeightLbs = roundWeightLbs(
    Math.max(rawChargeableWeightLbs, minChargeLbs),
  );

  const ratePerLbCents = isAir
    ? isMetro
      ? rateConfig.airMetroManilaPerLbCents
      : rateConfig.airProvincialPerLbCents
    : isMetro
      ? rateConfig.seaMetroManilaPerLbCents
      : rateConfig.seaProvincialPerLbCents;

  // For Sea Cargo, charge the greater of weight-based freight or CBM-based freight if volumetric mode is enabled
  const weightFreightCents = Math.round(billedWeightLbs * ratePerLbCents);
  const cbmFreightCents =
    !isAir && useVolumetric && volumeCbm > 0 && rateConfig.seaRatePerCbmCents > 0
      ? Math.round(volumeCbm * rateConfig.seaRatePerCbmCents)
      : 0;
  const baseFreightCents = Math.max(weightFreightCents, cbmFreightCents);

  const handlingCents = isAir
    ? rateConfig.airBaseHandlingCents
    : rateConfig.seaBaseHandlingCents;
  const repackFeeCents = includeRepack ? rateConfig.repackFeeCents : 0;
  const shoeboxRemovalFeeCents = includeShoeboxRemoval
    ? rateConfig.shoeboxRemovalFeeCents
    : 0;
  const insuranceCents =
    includeInsurance && declaredValueCents > 0
      ? Math.max(
          200,
          Math.round((declaredValueCents * rateConfig.insuranceRateBps) / 10000),
        )
      : 0;

  const safeOverdueCents = Math.max(0, Math.round(overdueStorageCents));

  const effectivePhpPerUsd = getEffectivePhpPerUsd(
    rateConfig.phpPerUsd,
    phpMarkupPercent,
  );

  const customsAssessment = assessPhCustomsDeMinimis({
    declaredValueUsdCents: declaredValueCents,
    phpPerUsd: effectivePhpPerUsd,
    deMinimisPhp: rateConfig.bocDeMinimisPhp,
    dutyRateBps: rateConfig.bocDutyRateBps,
    vatRateBps: rateConfig.bocVatRateBps,
    brokerageFeeCents: rateConfig.bocBrokerageFeeCents,
  });

  const subtotalBeforeDiscountCents =
    baseFreightCents +
    handlingCents +
    repackFeeCents +
    shoeboxRemovalFeeCents +
    insuranceCents +
    safeOverdueCents +
    (includeEstimatedDutiesInTotal
      ? customsAssessment.totalEstimatedDutiesAndFeesCents
      : 0);

  const promoResult = calculatePromoDiscountCents({
    voucher: promoVoucher,
    subtotalCents: baseFreightCents + handlingCents + repackFeeCents + shoeboxRemovalFeeCents,
    freightMethod,
  });

  const totalCents = Math.max(
    0,
    subtotalBeforeDiscountCents - promoResult.discountCents,
  );
  const totalPhpCents = usdCentsToPhpCents(totalCents, effectivePhpPerUsd);

  const transitDays = isAir
    ? isMetro
      ? rateConfig.airTransitDaysMm
      : rateConfig.airTransitDaysProv
    : isMetro
      ? rateConfig.seaTransitDaysMm
      : rateConfig.seaTransitDaysProv;

  return {
    freightMethod,
    destinationRegion,
    actualWeightLbs: roundWeightLbs(Math.max(0, actualWeightLbs)),
    volumetricWeightLbs,
    volumeCbm,
    rawChargeableWeightLbs,
    billedWeightLbs,
    ratePerLbCents,
    baseFreightCents,
    handlingCents,
    repackFeeCents,
    shoeboxRemovalFeeCents,
    insuranceCents,
    overdueStorageCents: safeOverdueCents,
    promoCode: promoResult.appliedCode,
    discountCents: promoResult.discountCents,
    subtotalBeforeDiscountCents,
    totalCents,
    totalPhpCents,
    effectivePhpPerUsd,
    customsAssessment,
    currency: "USD",
    transitDays,
  };
}

export function formatMoney(
  cents: number,
  currency: "USD" | "PHP" = "USD",
): string {
  const amount = cents / 100;
  return new Intl.NumberFormat(currency === "PHP" ? "en-PH" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function daysUntilExpiration(
  isoDate: string,
  nowMs: number = Date.now(),
): number {
  const diffMs = new Date(isoDate).getTime() - nowMs;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
