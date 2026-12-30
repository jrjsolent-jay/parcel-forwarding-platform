import type { DestinationRegion } from "./types";

export interface PhRegionOption {
  regionGroup: string;
  province: string;
  classification: DestinationRegion;
  sampleCities: string[];
  postalPrefix: string;
}

export const PH_PROVINCE_DIRECTORY: readonly PhRegionOption[] = [
  {
    regionGroup: "NCR (Metro Manila)",
    province: "Metro Manila",
    classification: "METRO_MANILA",
    sampleCities: [
      "Makati City",
      "Taguig City",
      "Quezon City",
      "Manila",
      "Pasig City",
      "Mandaluyong City",
      "Parañaque City",
      "Pasay City",
      "Muntinlupa City",
      "San Juan City",
      "Las Piñas City",
      "Marikina City",
      "Caloocan City",
      "Valenzuela City",
      "Malabon City",
      "Navotas City",
      "Pateros",
    ],
    postalPrefix: "1",
  },
  {
    regionGroup: "Region IV-A (CALABARZON)",
    province: "Cavite",
    classification: "PROVINCIAL",
    sampleCities: ["Bacoor", "Imus", "Dasmariñas", "Tagaytay", "General Trias", "Silang"],
    postalPrefix: "41",
  },
  {
    regionGroup: "Region IV-A (CALABARZON)",
    province: "Laguna",
    classification: "PROVINCIAL",
    sampleCities: ["Santa Rosa", "Biñan", "Calamba", "San Pedro", "Cabuyao", "Los Baños"],
    postalPrefix: "40",
  },
  {
    regionGroup: "Region IV-A (CALABARZON)",
    province: "Rizal",
    classification: "PROVINCIAL",
    sampleCities: ["Antipolo City", "Cainta", "Taytay", "Binangonan", "San Mateo"],
    postalPrefix: "18",
  },
  {
    regionGroup: "Region IV-A (CALABARZON)",
    province: "Batangas",
    classification: "PROVINCIAL",
    sampleCities: ["Batangas City", "Lipa City", "Tanauan", "Nasugbu", "Santo Tomas"],
    postalPrefix: "42",
  },
  {
    regionGroup: "Region III (Central Luzon)",
    province: "Bulacan",
    classification: "PROVINCIAL",
    sampleCities: ["Malolos", "Meycauayan", "San Jose del Monte", "Marilao", "Baliuag"],
    postalPrefix: "30",
  },
  {
    regionGroup: "Region III (Central Luzon)",
    province: "Pampanga",
    classification: "PROVINCIAL",
    sampleCities: ["Angeles City", "San Fernando", "Mabalacat", "Clark Freeport"],
    postalPrefix: "20",
  },
  {
    regionGroup: "CAR (Cordillera)",
    province: "Benguet",
    classification: "PROVINCIAL",
    sampleCities: ["Baguio City", "La Trinidad", "Itogon"],
    postalPrefix: "26",
  },
  {
    regionGroup: "Region I (Ilocos)",
    province: "Pangasinan",
    classification: "PROVINCIAL",
    sampleCities: ["Dagupan City", "Urdaneta", "San Carlos City", "Lingayen"],
    postalPrefix: "24",
  },
  {
    regionGroup: "Region VII (Central Visayas)",
    province: "Cebu",
    classification: "PROVINCIAL",
    sampleCities: ["Cebu City", "Mandaue City", "Lapu-Lapu City", "Talisay City", "Consolacion"],
    postalPrefix: "60",
  },
  {
    regionGroup: "Region VI (Western Visayas)",
    province: "Iloilo",
    classification: "PROVINCIAL",
    sampleCities: ["Iloilo City", "Pavia", "Oton", "Passi City"],
    postalPrefix: "50",
  },
  {
    regionGroup: "Region VI (Western Visayas)",
    province: "Negros Occidental",
    classification: "PROVINCIAL",
    sampleCities: ["Bacolod City", "Silay City", "Talisay City", "Bago City"],
    postalPrefix: "61",
  },
  {
    regionGroup: "Region XI (Davao Region)",
    province: "Davao del Sur",
    classification: "PROVINCIAL",
    sampleCities: ["Davao City", "Digos City", "Santa Cruz"],
    postalPrefix: "80",
  },
  {
    regionGroup: "Region X (Northern Mindanao)",
    province: "Misamis Oriental",
    classification: "PROVINCIAL",
    sampleCities: ["Cagayan de Oro", "El Salvador", "Gingoog"],
    postalPrefix: "90",
  },
  {
    regionGroup: "Region V (Bicol)",
    province: "Albay",
    classification: "PROVINCIAL",
    sampleCities: ["Legazpi City", "Tabaco City", "Ligao City"],
    postalPrefix: "45",
  },
  {
    regionGroup: "Region IX (Zamboanga Peninsula)",
    province: "Zamboanga del Sur",
    classification: "PROVINCIAL",
    sampleCities: ["Zamboanga City", "Pagadian City"],
    postalPrefix: "70",
  },
];

const METRO_MANILA_KEYWORDS = [
  "metro manila",
  "ncr",
  "national capital",
  "manila",
  "makati",
  "taguig",
  "bgc",
  "quezon city",
  "pasig",
  "mandaluyong",
  "parañaque",
  "paranaque",
  "pasay",
  "muntinlupa",
  "alabang",
  "san juan",
  "las piñas",
  "las pinas",
  "marikina",
  "caloocan",
  "valenzuela",
  "malabon",
  "navotas",
  "pateros",
];

/**
 * Auto-classifies a Philippine address as METRO_MANILA or PROVINCIAL for freight pricing.
 */
export function classifyPhDestinationRegion(
  province: string,
  city?: string,
  regionGroup?: string,
): DestinationRegion {
  const combined = `${regionGroup ?? ""} ${province} ${city ?? ""}`.toLowerCase().trim();
  const provinceNorm = province.toLowerCase().trim();

  if (provinceNorm === "metro manila" || provinceNorm === "ncr" || provinceNorm === "national capital region") {
    return "METRO_MANILA";
  }

  // Guard against false positives like "Manila" in a non-NCR barangay
  if (
    regionGroup?.toLowerCase().includes("ncr") ||
    regionGroup?.toLowerCase().includes("metro manila")
  ) {
    return "METRO_MANILA";
  }

  if (
    !provinceNorm &&
    METRO_MANILA_KEYWORDS.some((kw) => combined.includes(kw))
  ) {
    return "METRO_MANILA";
  }

  return "PROVINCIAL";
}

export function normalizePhMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("639") && digits.length === 12) {
    return `+63 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  if (digits.startsWith("09") && digits.length === 11) {
    return `+63 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  if (digits.startsWith("9") && digits.length === 10) {
    return `+63 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return raw.trim();
}
