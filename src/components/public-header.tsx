import Link from "next/link";
import { MapPin } from "lucide-react";
import type { BrandConfig } from "@/config/brand";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";

export function PublicHeader({ brand = DEFAULT_BRAND_CONFIG }: { brand?: BrandConfig }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e4e1d9] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f223d] text-white">
            <MapPin className="h-4 w-4 text-[#d95d24]" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[#0f223d]">
              {brand.brandName}
            </div>
            <div className="text-[10px] font-semibold tracking-wider text-[#7c8594] uppercase">
              {brand.tagline}
            </div>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#3d4654]">
          <Link href="/track" className="hover:text-[#d95d24]">
            Track
          </Link>
          <Link href="/rates" className="hover:text-[#d95d24]">
            Rates
          </Link>
          <Link href="/prohibited-items" className="hover:text-[#d95d24]">
            Prohibited Items
          </Link>
          <Link href="/faq" className="hover:text-[#d95d24]">
            FAQ
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-[#e4e1d9] px-3 py-1.5 text-[#0f223d] hover:bg-[#f7f6f2]"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg bg-[#d95d24] px-3 py-1.5 text-white hover:bg-[#be4d1a]"
          >
            My Suite
          </Link>
        </nav>
      </div>
    </header>
  );
}
