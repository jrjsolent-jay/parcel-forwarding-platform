import { describe, expect, it } from "vitest";
import {
  detectCarrierFromTracking,
  encodeCode39Bars,
  maskRecipientName,
  maskSuiteId,
} from "@/lib/domain/barcodes";
import {
  classifyPhDestinationRegion,
  normalizePhMobile,
} from "@/lib/domain/ph-locations";

describe("barcode carrier auto-detection", () => {
  it("detects UPS, Amazon TBA, USPS, FedEx, and DHL tracking formats", () => {
    expect(detectCarrierFromTracking("1Z999AA10123456784").carrier).toBe("UPS");
    expect(detectCarrierFromTracking("TBA309841225711").carrier).toBe(
      "Amazon Logistics",
    );
    expect(detectCarrierFromTracking("9400111899562541889012").carrier).toBe(
      "USPS",
    );
    expect(detectCarrierFromTracking("748902114578").carrier).toBe("FedEx");
    expect(detectCarrierFromTracking("4920194821").carrier).toBe("DHL");
    expect(detectCarrierFromTracking("ABC").carrier).toBe("Unknown");
  });

  it("encodes deterministic Code-39 SVG bar geometry", () => {
    const encoded = encodeCode39Bars("MP-AIR-8841209");
    expect(encoded.encodedText).toBe("MP-AIR-8841209");
    expect(encoded.bars.length).toBeGreaterThan(20);
    expect(encoded.totalWidth).toBeGreaterThan(100);
  });

  it("masks recipient names and suite IDs for public /track privacy", () => {
    expect(maskRecipientName("Maria Santos")).toBe("M**** S****");
    expect(maskSuiteId("SUITE-10042")).toBe("SUITE-***42");
  });
});

describe("Philippine address region auto-classification", () => {
  it("classifies NCR/Metro Manila vs Provincial accurately", () => {
    expect(classifyPhDestinationRegion("Metro Manila", "Taguig City")).toBe(
      "METRO_MANILA",
    );
    expect(classifyPhDestinationRegion("Cebu", "Cebu City")).toBe("PROVINCIAL");
    expect(classifyPhDestinationRegion("Davao del Sur", "Davao City")).toBe(
      "PROVINCIAL",
    );
  });

  it("normalizes Philippine mobile numbers to +63 format", () => {
    expect(normalizePhMobile("09175550192")).toBe("+63 917 555 0192");
    expect(normalizePhMobile("639185550244")).toBe("+63 918 555 0244");
  });
});
