import { z } from "zod";

export const userRoleSchema = z.enum(["customer", "warehouse_staff", "admin"]);
export const freightMethodSchema = z.enum(["AIR_EXPRESS", "SEA_CARGO"]);
export const destinationRegionSchema = z.enum(["METRO_MANILA", "PROVINCIAL"]);
export const lastMileCourierSchema = z.enum([
  "LBC",
  "J&T Express",
  "NinjaVan",
  "In-House Fleet",
  "2GO Express",
]);

export const phAddressSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(2, "Address label is required").max(60),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(100),
  phone: z
    .string()
    .trim()
    .min(9, "Valid Philippine mobile number required (+63 9XX...)")
    .max(24),
  streetAddress: z.string().trim().min(4, "Street address / unit is required").max(160),
  barangay: z.string().trim().min(2, "Barangay is required").max(80),
  city: z.string().trim().min(2, "City / municipality is required").max(80),
  province: z.string().trim().min(2, "Province is required").max(80),
  regionGroup: z.string().trim().max(80).optional(),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Philippine postal code must be 4 digits"),
  isDefault: z.boolean().default(false),
});

export const brandSettingsSchema = z.object({
  brandName: z.string().trim().min(2).max(60),
  shortName: z.string().trim().min(1).max(6),
  tagline: z.string().trim().min(2).max(80),
  legalEntityName: z.string().trim().min(2).max(120),
  domain: z.string().trim().min(3).max(80),
  supportEmail: z.string().trim().email(),
  billingEmail: z.string().trim().email(),
  claimsEmail: z.string().trim().email(),
  supportPhonePh: z.string().trim().min(5).max(32),
  footerAttribution: z.string().trim().min(2).max(140),
  logoMarkText: z.string().trim().min(1).max(4),
  usdToPhpMarkupPercent: z.coerce.number().finite().min(0).max(20),
  freeStorageDays: z.coerce.number().int().min(1).max(180),
  overdueStorageFeePerDayCents: z.coerce.number().int().min(0).max(5000),
  bocDeMinimisPhp: z.coerce.number().int().min(1000).max(100000),
  warehouse: z.object({
    recipientPrefix: z.string().trim().min(2).max(100),
    hubName: z.string().trim().min(2).max(100),
    streetLine1: z.string().trim().min(4).max(140),
    streetLine2Hint: z.string().trim().min(2).max(140),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(10),
    postalCode: z.string().trim().min(4).max(20),
    country: z.string().trim().min(2).max(60),
    phone: z.string().trim().min(5).max(32),
    iataOriginCode: z.string().trim().min(2).max(10),
    oceanPortOrigin: z.string().trim().min(2).max(80),
  }),
});

export const preAlertSchema = z.object({
  trackingNumber: z.string().trim().min(4, "Tracking number is required").max(64),
  carrier: z.string().trim().min(2, "Carrier is required").max(40),
  merchantName: z.string().trim().min(2, "Merchant name is required").max(80),
  declaredItems: z.string().trim().min(3, "Describe the contents").max(300),
  declaredValueUsd: z.coerce
    .number()
    .finite()
    .positive("Declared value must be greater than 0")
    .max(50000),
  notes: z.string().trim().max(400).optional(),
});

export const intakeParcelSchema = z.object({
  suiteId: z
    .string()
    .trim()
    .regex(/^SUITE-[0-9]{5,}$/, "Suite ID must match SUITE-XXXXX format"),
  trackingNumber: z.string().trim().min(4).max(64),
  carrier: z.string().trim().min(2).max(40),
  merchantName: z.string().trim().min(2).max(80),
  description: z.string().trim().min(3).max(240),
  declaredValueUsd: z.coerce.number().finite().min(0).max(50000).default(0),
  actualWeightLbs: z.coerce.number().finite().positive().max(2000),
  lengthIn: z.coerce.number().finite().positive().max(200),
  widthIn: z.coerce.number().finite().positive().max(200),
  heightIn: z.coerce.number().finite().positive().max(200),
  rackBinCode: z.string().trim().min(2).max(32),
  intakePhotoUrls: z
    .array(
      z
        .string()
        .trim()
        .refine(
          (val) =>
            val.startsWith("/") ||
            val.startsWith("https://") ||
            val.startsWith("http://") ||
            val.startsWith("data:image/"),
          "Photo URL must be relative, http(s), or image data URL",
        ),
    )
    .max(8)
    .default([]),
  isProhibited: z.boolean().default(false),
  prohibitedReason: z.string().trim().max(200).optional(),
  isSeaCargoOnly: z.boolean().default(false),
  isFragile: z.boolean().default(false),
  damagedOnArrival: z.boolean().default(false),
  condition: z
    .enum([
      "INTACT",
      "DAMAGED_ON_ARRIVAL",
      "WET_OR_CRUSHED",
      "OPENED_BY_CARRIER",
      "REPACK_RECOMMENDED",
    ])
    .default("INTACT"),
  intakeNotes: z.string().trim().max(500).optional(),
});

export const customsItemSchema = z.object({
  description: z.string().trim().min(2).max(120),
  quantity: z.coerce.number().int().min(1).max(999),
  declaredValueCents: z.coerce.number().int().min(1).max(50_000_000),
  hsCodeHint: z.string().trim().max(20).optional(),
  category: z.string().trim().max(60).optional(),
});

export const createConsolidationSchema = z.object({
  parcelIds: z.array(z.string().min(1)).min(1, "Select at least one parcel"),
  removeShoeboxesOption: z.boolean().default(false),
  repackOption: z.boolean().default(true),
  insuranceOption: z.boolean().default(true),
  freightMethod: freightMethodSchema,
  destinationRegion: destinationRegionSchema,
  deliveryAddressId: z.string().min(1),
  promoCode: z.string().trim().max(32).optional(),
  customsItems: z.array(customsItemSchema).min(1),
});

export const packConsolidationSchema = z.object({
  masterLengthIn: z.coerce.number().finite().positive().max(200),
  masterWidthIn: z.coerce.number().finite().positive().max(200),
  masterHeightIn: z.coerce.number().finite().positive().max(200),
  masterActualWeightLbs: z.coerce.number().finite().positive().max(2000),
});

export const buyForMeCreateSchema = z.object({
  productUrl: z
    .string()
    .trim()
    .url("Provide a valid US merchant product URL")
    .refine(
      (u) => u.startsWith("https://") || u.startsWith("http://"),
      "URL must use http or https",
    ),
  itemTitle: z.string().trim().min(3).max(140),
  optionsNotes: z.string().trim().max(300).default(""),
  quantity: z.coerce.number().int().min(1).max(50),
  estimatedUnitPriceUsd: z.coerce.number().finite().positive().max(20000),
});

export const buyForMeUpdateSchema = z.object({
  action: z.enum([
    "SEND_QUOTE",
    "APPROVE",
    "MARK_PURCHASED",
    "MARK_ARRIVED",
    "CANCEL",
  ]),
  unitPriceCents: z.coerce.number().int().positive().max(50_000_000).optional(),
  usSalesTaxCents: z.coerce.number().int().min(0).max(5_000_000).optional(),
  domesticShippingCents: z.coerce.number().int().min(0).max(5_000_000).optional(),
  adminNotes: z.string().trim().max(300).optional(),
  merchantOrderNumber: z.string().trim().max(80).optional(),
  incomingTrackingNumber: z.string().trim().max(80).optional(),
});

export const parcelRequestCreateSchema = z.object({
  parcelId: z.string().min(1),
  type: z.enum([
    "EXTRA_PHOTOS",
    "RETURN_TO_SENDER",
    "ABANDON_DISPOSE",
    "SPLIT_REPACK",
  ]),
  instructions: z.string().trim().min(4).max(500),
  returnLabelUrl: z.string().trim().max(200000).optional(),
});

export const parcelRequestUpdateSchema = z.object({
  status: z.enum(["IN_PROGRESS", "COMPLETED", "REJECTED"]),
  resolutionNotes: z.string().trim().max(500).optional(),
});

export const claimCreateSchema = z.object({
  shipmentId: z.string().min(1),
  reason: z.enum([
    "DAMAGED_IN_TRANSIT",
    "MISSING_ITEM",
    "LOST_SHIPMENT",
    "WRONG_ITEM",
  ]),
  claimedAmountUsd: z.coerce.number().finite().positive().max(50000),
  description: z.string().trim().min(10).max(1000),
  evidencePhotoUrls: z.array(z.string().trim()).max(6).default([]),
});

export const claimUpdateSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "APPROVED_REFUND", "DENIED", "PAID"]),
  approvedAmountUsd: z.coerce.number().finite().min(0).max(50000).optional(),
  adminResolutionNotes: z.string().trim().max(500).optional(),
});

export const rateConfigUpdateSchema = z.object({
  phpPerUsd: z.coerce.number().finite().positive().max(500),
  airMetroManilaPerLbCents: z.coerce.number().int().positive().max(50000),
  airProvincialPerLbCents: z.coerce.number().int().positive().max(50000),
  airMinChargeLbs: z.coerce.number().finite().positive().max(50),
  airBaseHandlingCents: z.coerce.number().int().min(0).max(50000),
  airUseVolumetric: z.boolean().optional(),
  airVolumetricDivisor: z.coerce.number().int().min(100).max(400).optional(),
  seaMetroManilaPerLbCents: z.coerce.number().int().positive().max(50000),
  seaProvincialPerLbCents: z.coerce.number().int().positive().max(50000),
  seaMinChargeLbs: z.coerce.number().finite().positive().max(100),
  seaBaseHandlingCents: z.coerce.number().int().min(0).max(50000),
  seaUseVolumetric: z.boolean().optional(),
  seaVolumetricDivisor: z.coerce.number().int().min(100).max(400).optional(),
  seaRatePerCbmCents: z.coerce.number().int().min(0).max(200000).optional(),
  repackFeeCents: z.coerce.number().int().min(0).max(20000),
  shoeboxRemovalFeeCents: z.coerce.number().int().min(0).max(20000),
  insuranceRateBps: z.coerce.number().int().min(0).max(2000),
  overdueStoragePerDayCents: z.coerce.number().int().min(0).max(5000).optional(),
  bocDeMinimisPhp: z.coerce.number().int().min(1000).max(100000).optional(),
  bocDutyRateBps: z.coerce.number().int().min(0).max(5000).optional(),
  bocVatRateBps: z.coerce.number().int().min(0).max(3000).optional(),
  bocBrokerageFeeCents: z.coerce.number().int().min(0).max(20000).optional(),
});

export const manifestCreateSchema = z.object({
  manifestNumber: z.string().trim().min(4).max(64),
  freightMethod: freightMethodSchema,
  carrierName: z.string().trim().min(2).max(80),
  flightOrVesselNumber: z.string().trim().min(2).max(80),
  departureDate: z.string().trim().min(8).max(20),
  etaDate: z.string().trim().min(8).max(20),
  consolidationIds: z.array(z.string().min(1)).min(1),
  notes: z.string().trim().max(300).optional(),
});

export const manifestAdvanceSchema = z.object({
  nextStatus: z.enum([
    "DEPARTED_US_HUB",
    "ARRIVED_MNL_PORT",
    "BOC_CLEARED",
    "HANDED_TO_COURIER",
    "CLOSED",
  ]),
  lastMileCourier: lastMileCourierSchema.optional(),
  lastMileTrackingPrefix: z.string().trim().max(40).optional(),
  note: z.string().trim().max(300).optional(),
});

export const checkoutRequestSchema = z.object({
  consolidationId: z.string().min(1),
  provider: z.enum(["STRIPE", "PAYMONGO"]).default("STRIPE"),
  paymentMethodType: z
    .enum(["CARD_USD", "QRPH", "GCASH", "MAYA", "CARD_PHP"])
    .optional(),
  promoCode: z.string().trim().max(32).optional(),
  simulateConfirm: z.boolean().optional(),
});
