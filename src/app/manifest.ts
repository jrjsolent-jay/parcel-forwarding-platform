import type { MetadataRoute } from "next";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${DEFAULT_BRAND_CONFIG.brandName} — US-to-PH Parcel Forwarding`,
    short_name: DEFAULT_BRAND_CONFIG.brandName,
    description:
      "Shop US stores with your personal NC warehouse suite, consolidate parcels, pay in USD or PHP QRPh, and track to the Philippines.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: DEFAULT_BRAND_CONFIG.primaryColorHex,
    icons: [
      {
        src: "/images/hero-logistics.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
