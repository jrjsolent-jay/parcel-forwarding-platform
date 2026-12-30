export type DetectedCarrier =
  | "UPS"
  | "USPS"
  | "FedEx"
  | "DHL"
  | "Amazon Logistics"
  | "Unknown";

export interface CarrierDetectionResult {
  carrier: DetectedCarrier;
  normalizedTracking: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  patternLabel: string;
}

/**
 * Auto-detects US parcel carrier from a scanned or typed tracking number.
 * Supports UPS, USPS, FedEx, DHL Express, and Amazon TBA formats.
 */
export function detectCarrierFromTracking(rawTracking: string): CarrierDetectionResult {
  const cleaned = rawTracking.replace(/[\s-]+/g, "").toUpperCase();

  if (!cleaned) {
    return {
      carrier: "Unknown",
      normalizedTracking: "",
      confidence: "LOW",
      patternLabel: "Empty input",
    };
  }

  // Amazon Logistics (TBA/TBC/TBM + 9-12 digits)
  if (/^TB[ACM]\d{9,15}$/.test(cleaned)) {
    return {
      carrier: "Amazon Logistics",
      normalizedTracking: cleaned,
      confidence: "HIGH",
      patternLabel: "Amazon TBA/TBC/TBM",
    };
  }

  // UPS (1Z + 16 alphanumeric chars)
  if (/^1Z[A-Z0-9]{16}$/.test(cleaned)) {
    return {
      carrier: "UPS",
      normalizedTracking: cleaned,
      confidence: "HIGH",
      patternLabel: "UPS 1Z 18-char",
    };
  }

  // USPS (20-22 digits starting with 94/93/92/95 or 13-char S10 ending in US)
  if (
    /^(94|93|92|95|91)\d{18,22}$/.test(cleaned) ||
    /^(EA|EC|CP|RA|LZ)\d{9}US$/.test(cleaned) ||
    /^420\d{22,30}$/.test(cleaned)
  ) {
    return {
      carrier: "USPS",
      normalizedTracking: cleaned,
      confidence: "HIGH",
      patternLabel: "USPS IMpb / S10",
    };
  }

  // FedEx (12, 14, 15, 20, 22 digits; Door Tag DT + 12 digits)
  if (
    /^DT\d{12}$/.test(cleaned) ||
    /^\d{12}$/.test(cleaned) ||
    /^\d{15}$/.test(cleaned) ||
    /^(0201|96\d{2})\d{16,18}$/.test(cleaned) ||
    /^\d{20}$/.test(cleaned)
  ) {
    return {
      carrier: "FedEx",
      normalizedTracking: cleaned,
      confidence: cleaned.length === 12 || cleaned.length === 15 ? "HIGH" : "MEDIUM",
      patternLabel: `FedEx ${cleaned.length}-digit`,
    };
  }

  // DHL Express (10 digits, JD01..., or JJD...)
  if (
    /^\d{10}$/.test(cleaned) ||
    /^(JD|JJD)\d{16,20}$/.test(cleaned)
  ) {
    return {
      carrier: "DHL",
      normalizedTracking: cleaned,
      confidence: "HIGH",
      patternLabel: "DHL Express Waybill",
    };
  }

  // Partial prefix fallback for live scanner feedback
  if (cleaned.startsWith("1Z")) {
    return { carrier: "UPS", normalizedTracking: cleaned, confidence: "MEDIUM", patternLabel: "UPS prefix" };
  }
  if (cleaned.startsWith("TBA") || cleaned.startsWith("TBC")) {
    return { carrier: "Amazon Logistics", normalizedTracking: cleaned, confidence: "MEDIUM", patternLabel: "Amazon prefix" };
  }
  if (cleaned.startsWith("9400") || cleaned.startsWith("9205") || cleaned.startsWith("9261")) {
    return { carrier: "USPS", normalizedTracking: cleaned, confidence: "MEDIUM", patternLabel: "USPS prefix" };
  }

  return {
    carrier: "Unknown",
    normalizedTracking: cleaned,
    confidence: "LOW",
    patternLabel: "Unrecognized format",
  };
}

/**
 * Generates deterministic linear barcode bar widths (Code-39 style visual pattern)
 * for thermal labels and print views without external runtime dependencies.
 * Every ASCII alphanumeric char plus '-' '.' ' ' '/' is supported.
 */
const CODE39_PATTERNS: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", "A": "wnnnnwnnw", "B": "nnwnnwnnw",
  "C": "wnwnnwnnn", "D": "nnnnwwnnw", "E": "wnnnwwnnn", "F": "nnwnwwnnn",
  "G": "nnnnnwwnw", "H": "wnnnnwwnn", "I": "nnwnnwwnn", "J": "nnnnwwwnn",
  "K": "wnnnnnnww", "L": "nnwnnnnww", "M": "wnwnnnnwn", "N": "nnnnwnnww",
  "O": "wnnnwnnwn", "P": "nnwnwnnwn", "Q": "nnnnnnwww", "R": "wnnnnnwwn",
  "S": "nnwnnnwwn", "T": "nnnnwnwwn", "U": "wwnnnnnnw", "V": "nwwnnnnnw",
  "W": "wwwnnnnnn", "X": "nwnnwnnnw", "Y": "wwnnwnnnn", "Z": "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn",
  "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn",
};

export interface BarcodeBar {
  x: number;
  width: number;
}

export function encodeCode39Bars(rawValue: string): {
  bars: BarcodeBar[];
  totalWidth: number;
  encodedText: string;
} {
  const sanitized = rawValue
    .toUpperCase()
    .replace(/[^0-9A-Z\-. $/+%]/g, "");
  const wrapped = `*${sanitized}*`;
  const narrow = 2;
  const wide = 5;
  const bars: BarcodeBar[] = [];
  let cursor = 8; // quiet zone

  for (let i = 0; i < wrapped.length; i++) {
    const ch = wrapped[i]!;
    const pattern = CODE39_PATTERNS[ch] ?? CODE39_PATTERNS["-"]!;
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === "w" ? wide : narrow;
      if (j % 2 === 0) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w;
    }
    cursor += narrow; // inter-character gap
  }

  return { bars, totalWidth: cursor + 8, encodedText: sanitized };
}

export function maskRecipientName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Recipient";
  return parts
    .map((part) => {
      if (part.length <= 2) return `${part[0] ?? ""}*`;
      return `${part[0]}${"*".repeat(Math.min(part.length - 1, 4))}`;
    })
    .join(" ");
}

export function maskSuiteId(suiteId: string): string {
  if (suiteId.length <= 4) return "SUITE-***";
  return `${suiteId.slice(0, 6)}***${suiteId.slice(-2)}`;
}
