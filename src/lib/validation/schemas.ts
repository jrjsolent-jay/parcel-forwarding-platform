import { z } from "zod";

export const userRoleSchema = z.enum(["customer", "warehouse_staff", "admin"]);
export const freightMethodSchema = z.enum(["AIR_EXPRESS", "SEA_CARGO"]);
export const destinationRegionSchema = z.enum(["METRO_MANILA", "PROVINCIAL"]);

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
          (val) => val.startsWith("/") || val.startsWith("https://") || val.startsWith("http://"),
          "Photo URL must be relative or http(s)",
        ),
    )
    .max(6)
    .default([]),
  isProhibited: z.boolean().default(false),
  isFragile: z.boolean().default(false),
  intakeNotes: z.string().trim().max(500).optional(),
});

export const customsItemSchema = z.object({
  description: z.string().trim().min(2).max(120),
  quantity: z.coerce.number().int().min(1).max(999),
  declaredValueCents: z.coerce.number().int().min(1).max(50_000_000),
  hsCodeHint: z.string().trim().max(20).optional(),
});

export const createConsolidationSchema = z.object({
  parcelIds: z.array(z.string().min(1)).min(1, "Select at least one parcel"),
  removeShoeboxesOption: z.boolean().default(false),
  repackOption: z.boolean().default(true),
  insuranceOption: z.boolean().default(true),
  freightMethod: freightMethodSchema,
  destinationRegion: destinationRegionSchema,
  deliveryAddressId: z.string().min(1),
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
  action: z.enum(["APPROVE", "MARK_PURCHASED", "MARK_ARRIVED", "CANCEL"]),
  unitPriceCents: z.coerce.number().int().positive().max(50_000_000).optional(),
});

export const rateConfigUpdateSchema = z.object({
  phpPerUsd: z.coerce.number().finite().positive().max(500),
  airMetroManilaPerLbCents: z.coerce.number().int().positive().max(50000),
  airProvincialPerLbCents: z.coerce.number().int().positive().max(50000),
  airMinChargeLbs: z.coerce.number().finite().positive().max(50),
  airBaseHandlingCents: z.coerce.number().int().min(0).max(50000),
  seaMetroManilaPerLbCents: z.coerce.number().int().positive().max(50000),
  seaProvincialPerLbCents: z.coerce.number().int().positive().max(50000),
  seaMinChargeLbs: z.coerce.number().finite().positive().max(100),
  seaBaseHandlingCents: z.coerce.number().int().min(0).max(50000),
  repackFeeCents: z.coerce.number().int().min(0).max(20000),
  shoeboxRemovalFeeCents: z.coerce.number().int().min(0).max(20000),
  insuranceRateBps: z.coerce.number().int().min(0).max(2000),
});

export const checkoutRequestSchema = z.object({
  consolidationId: z.string().min(1),
});
