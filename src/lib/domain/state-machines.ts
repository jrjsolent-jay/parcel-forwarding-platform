import type {
  BuyForMeStatus,
  ConsolidationStatus,
  ParcelStatus,
  ShipmentMilestoneTitle,
} from "./types";

export const PARCEL_TRANSITIONS: Record<ParcelStatus, readonly ParcelStatus[]> = {
  STORED: ["IN_CONSOLIDATION", "HOLD"],
  HOLD: ["STORED"],
  IN_CONSOLIDATION: ["SHIPPED", "STORED"],
  SHIPPED: [],
};

export const CONSOLIDATION_TRANSITIONS: Record<
  ConsolidationStatus,
  readonly ConsolidationStatus[]
> = {
  REQUESTED: ["PACKING", "READY_FOR_DISPATCH", "CANCELLED"],
  PACKING: ["READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED"],
  SHIPPED: [],
  CANCELLED: [],
};

export const BUY_FOR_ME_TRANSITIONS: Record<
  BuyForMeStatus,
  readonly BuyForMeStatus[]
> = {
  QUOTED: ["APPROVED", "CANCELLED"],
  APPROVED: ["PURCHASED", "CANCELLED"],
  PURCHASED: ["ARRIVED_AT_WAREHOUSE"],
  ARRIVED_AT_WAREHOUSE: [],
  CANCELLED: [],
};

export const SHIPMENT_MILESTONE_ORDER: readonly ShipmentMilestoneTitle[] = [
  "US Warehouse Received",
  "Consolidated & Repacked",
  "Departed US Hub",
  "PH Customs Clearance",
  "Out for Delivery",
  "Delivered",
];

export function canTransitionParcel(from: ParcelStatus, to: ParcelStatus): boolean {
  return PARCEL_TRANSITIONS[from].includes(to);
}

export function canTransitionConsolidation(
  from: ConsolidationStatus,
  to: ConsolidationStatus,
): boolean {
  return CONSOLIDATION_TRANSITIONS[from].includes(to);
}

export function canTransitionBuyForMe(
  from: BuyForMeStatus,
  to: BuyForMeStatus,
): boolean {
  return BUY_FOR_ME_TRANSITIONS[from].includes(to);
}

export function assertParcelTransition(from: ParcelStatus, to: ParcelStatus): void {
  if (!canTransitionParcel(from, to)) {
    throw new Error(`Invalid parcel transition from ${from} to ${to}`);
  }
}

export function assertConsolidationTransition(
  from: ConsolidationStatus,
  to: ConsolidationStatus,
): void {
  if (!canTransitionConsolidation(from, to)) {
    throw new Error(`Invalid consolidation transition from ${from} to ${to}`);
  }
}

export function assertBuyForMeTransition(
  from: BuyForMeStatus,
  to: BuyForMeStatus,
): void {
  if (!canTransitionBuyForMe(from, to)) {
    throw new Error(`Invalid Buy-For-Me transition from ${from} to ${to}`);
  }
}
