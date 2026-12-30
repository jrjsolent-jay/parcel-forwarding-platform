import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: `${DEFAULT_BRAND_CONFIG.brandName} — US-to-Philippines Parcel Forwarding & Consolidation`,
    template: `%s | ${DEFAULT_BRAND_CONFIG.brandName}`,
  },
  description: `Shop any US store with your personal ${DEFAULT_BRAND_CONFIG.warehouse.city}, ${DEFAULT_BRAND_CONFIG.warehouse.state} suite address, consolidate packages with free ${DEFAULT_BRAND_CONFIG.freeStorageDays}-day storage, pay in USD or PHP QRPh, and ship via Air Express or Sea Cargo to the Philippines.`,
  applicationName: DEFAULT_BRAND_CONFIG.brandName,
  keywords: [
    "US to Philippines parcel forwarding",
    "package consolidation",
    "balibkayan box",
    "air express philippines",
    "sea cargo philippines",
    "buy for me US",
  ],
};

export const viewport: Viewport = {
  themeColor: DEFAULT_BRAND_CONFIG.primaryColorHex,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen overflow-x-hidden bg-[#f7f6f2] text-[#0f223d] antialiased">
        {children}
      </body>
    </html>
  );
}
