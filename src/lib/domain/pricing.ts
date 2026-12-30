import type {
  DestinationRegion,
  FreightMethod,
  FreightQuoteBreakdown,
  FreightRateConfig,
  WarehouseParcel,
} from "./types";

export const VOLUMETRIC_DIVISOR = 166;

export const US_WAREHOUSE_ADDRESS = {
  recipientPrefix: "ManilaPort Forwarding",
  streetLine1: "2815 Gateway Commerce Pkwy",
  city: "Morrisville",
  state: "NC",
  postalCode: "27560",
  country: "United States",
  phone: "+1 (919) 555-0148",
} as const;

export function roundWeightLbs(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes volumetric weight in pounds using the standard US-to-PH air/sea divisor:
 * (length_in * width_in * height_in) / 166
 */
export function calculateVolumetricWeightLbs(
  lengthIn: number,
  widthIn: number,
  heightIn: number,
): number {
  if (lengthIn <= 0 || widthIn <= 0 || heightIn <= 0) {
    return 0;
  }
  return roundWeightLbs((lengthIn * widthIn * heightIn) / VOLUMETRIC_DIVISOR);
}

/**
 * Returns the chargeable weight in pounds: max(actual_weight_lbs, volumetric_weight_lbs).
 */
export function calculateChargeableWeightLbs(
  actualWeightLbs: number,
  lengthIn: number,
  widthIn: number,
  heightIn: number,
): number {
  const actual = actualWeightLbs > 0 ? roundWeightLbs(actualWeightLbs) : 0;
  const volumetric = calculateVolumetricWeightLbs(lengthIn, widthIn, heightIn);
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
  savedWeightLbs: number;
  originalChargeableWeightLbs: number;
} {
  if (parcels.length === 0) {
    return {
      estimatedActualWeightLbs: 0,
      estimatedChargeableWeightLbs: 0,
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
  const estimatedVolumetricWeightLbs = roundWeightLbs(
    (totalVolume * volumeFactor) / VOLUMETRIC_DIVISOR,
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
    savedWeightLbs,
    originalChargeableWeightLbs,
  };
}

export function usdCentsToPhpCents(usdCents: number, phpPerUsd: number): number {
  return Math.round(usdCents * phpPerUsd);
}

export interface FreightQuoteInput {
  actualWeightLbs: number;
  lengthIn?: number;
  widthIn?: number;
  heightIn?: number;
  overrideChargeableWeightLbs?: number;
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  rateConfig: FreightRateConfig;
  declaredValueCents?: number;
  includeInsurance?: boolean;
  includeRepack?: boolean;
  includeShoeboxRemoval?: boolean;
}

/**
 * Authoritative integer-cent pricing calculator for Air Express vs. Sea Cargo.
 * Always recompute on the server before creating Stripe Checkout Sessions.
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
    freightMethod,
    destinationRegion,
    rateConfig,
    declaredValueCents = 0,
    includeInsurance = false,
    includeRepack = false,
    includeShoeboxRemoval = false,
  } = input;

  const volumetricWeightLbs =
    lengthIn > 0 && widthIn > 0 && heightIn > 0
      ? calculateVolumetricWeightLbs(lengthIn, widthIn, heightIn)
      : 0;

  const rawChargeableWeightLbs =
    overrideChargeableWeightLbs !== undefined
      ? roundWeightLbs(Math.max(0, overrideChargeableWeightLbs))
      : calculateChargeableWeightLbs(actualWeightLbs, lengthIn, widthIn, heightIn);

  const isAir = freightMethod === "AIR_EXPRESS";
  const isMetro = destinationRegion === "METRO_MANILA";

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

  const baseFreightCents = Math.round(billedWeightLbs * ratePerLbCents);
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

  const totalCents =
    baseFreightCents +
    handlingCents +
    repackFeeCents +
    shoeboxRemovalFeeCents +
    insuranceCents;

  const totalPhpCents = usdCentsToPhpCents(totalCents, rateConfig.phpPerUsd);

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
    rawChargeableWeightLbs,
    billedWeightLbs,
    ratePerLbCents,
    baseFreightCents,
    handlingCents,
    repackFeeCents,
    shoeboxRemovalFeeCents,
    insuranceCents,
    totalCents,
    totalPhpCents,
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
