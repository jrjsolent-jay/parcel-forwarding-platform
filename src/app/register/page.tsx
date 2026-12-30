"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Sparkles } from "lucide-react";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+63 9");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone }),
      });
      const data = (await res.json()) as {
        error?: string;
        profile?: { suiteId: string };
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to register account.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7f6f2] px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f223d] text-white">
          <MapPin className="h-5 w-5 text-[#d95d24]" />
        </div>
        <div>
          <div className="text-lg font-bold text-[#0f223d]">
            {DEFAULT_BRAND_CONFIG.brandName}
          </div>
          <div className="text-[11px] font-medium text-[#5b6472]">
            {DEFAULT_BRAND_CONFIG.tagline}
          </div>
        </div>
      </Link>

      <div className="card-surface w-full max-w-md p-7">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-[11px] font-semibold text-[#be4d1a]">
          <Sparkles className="h-3 w-3" />
          Auto-assigns unique SUITE-XXXXX ID
        </div>
        <h1 className="mt-3 text-xl font-bold text-[#0f223d]">
          Create your US-to-PH forwarding suite
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Receive your personal {DEFAULT_BRAND_CONFIG.warehouse.city},{" "}
          {DEFAULT_BRAND_CONFIG.warehouse.state} address immediately after signup.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#0f223d]" htmlFor="reg-name">
              Full Name
            </label>
            <input
              id="reg-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Juan Dela Cruz"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#0f223d]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f223d]" htmlFor="reg-email">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="juan@example.ph"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#0f223d]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#0f223d]" htmlFor="reg-phone">
              Philippine Mobile Number (+63)
            </label>
            <input
              id="reg-phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+63 917 555 0100"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm font-mono text-[#0f223d] outline-none focus:border-[#0f223d]"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full cursor-pointer rounded-lg bg-[#d95d24] py-2.5 text-sm font-semibold text-white transition hover:bg-[#be4d1a]"
          >
            {busy ? "Generating Suite..." : "Create Free Suite Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5b6472]">
          Already have a suite?{" "}
          <Link href="/login" className="font-semibold text-[#0f223d] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
