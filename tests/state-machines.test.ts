import { describe, expect, it } from "vitest";
import {
  assertBuyForMeTransition,
  assertConsolidationTransition,
  assertParcelTransition,
} from "@/lib/domain/state-machines";

describe("domain state machines", () => {
  it("allows valid parcel transitions and blocks invalid jumps", () => {
    expect(() => assertParcelTransition("STORED", "IN_CONSOLIDATION")).not.toThrow();
    expect(() => assertParcelTransition("STORED", "HOLD")).not.toThrow();
    expect(() => assertParcelTransition("HOLD", "STORED")).not.toThrow();
    expect(() => assertParcelTransition("STORED", "SHIPPED")).toThrow(
      /Invalid parcel transition/,
    );
    expect(() => assertParcelTransition("SHIPPED", "STORED")).toThrow(
      /Invalid parcel transition/,
    );
  });

  it("enforces consolidation lifecycle transitions", () => {
    expect(() =>
      assertConsolidationTransition("REQUESTED", "READY_FOR_DISPATCH"),
    ).not.toThrow();
    expect(() =>
      assertConsolidationTransition("READY_FOR_DISPATCH", "PAID"),
    ).not.toThrow();
    expect(() =>
      assertConsolidationTransition("REQUESTED", "SHIPPED"),
    ).toThrow(/Invalid consolidation transition/);
  });

  it("enforces Buy-For-Me quote approval transitions", () => {
    expect(() => assertBuyForMeTransition("QUOTED", "APPROVED")).not.toThrow();
    expect(() =>
      assertBuyForMeTransition("APPROVED", "PURCHASED"),
    ).not.toThrow();
    expect(() =>
      assertBuyForMeTransition("QUOTED", "ARRIVED_AT_WAREHOUSE"),
    ).toThrow(/Invalid Buy-For-Me transition/);
  });
});
