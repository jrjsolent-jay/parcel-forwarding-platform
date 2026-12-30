"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Layers, Mail, MapPin, ShieldCheck, User } from "lucide-react";
import { DEFAULT_BRAND_CONFIG } from "@/config/brand";
import type { UserRole } from "@/lib/domain/types";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busyRole, setBusyRole] = useState<UserRole | null>(null);

  async function handleDemoLogin(role: UserRole, href: string) {
    setBusyRole(role);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/demo-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (res.ok) {
        router.push(href);
        router.refresh();
      }
    } finally {
      setBusyRole(null);
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(
      "Supabase Auth is in Demo Fallback Mode on this environment. Use the Instant Demo Login buttons below or configure NEXT_PUBLIC_SUPABASE_URL to enable live email/password and OAuth sign-in.",
    );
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
        <h1 className="text-xl font-bold text-[#0f223d]">Sign in to your account</h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Access your US warehouse suite, consolidations, and shipment tracking.
        </p>

        <form onSubmit={handleFormSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#0f223d]" htmlFor="login-email">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.ph"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#0f223d]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#0f223d]" htmlFor="login-pw">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#d95d24] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-pw"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#0f223d]"
            />
          </div>

          <button
            type="submit"
            className="w-full cursor-pointer rounded-lg bg-[#0f223d] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1d3659]"
          >
            Sign In
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusMsg(
                "Magic link & Google OAuth hooks activate automatically once Supabase Auth keys are added to .env.local.",
              )
            }
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#e4e1d9] bg-white py-2 text-xs font-semibold text-[#0f223d] transition hover:bg-[#f7f6f2]"
          >
            <Mail className="h-3.5 w-3.5 text-[#5b6472]" />
            Send Magic Link / Continue with Google
          </button>
        </form>

        {statusMsg && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {statusMsg}
          </div>
        )}

        <div className="mt-6 border-t border-[#e4e1d9] pt-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-[#7c8594] uppercase">
              Instant Demo Login
            </span>
            <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#be4d1a]">
              No Keys Required
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { role: "customer" as const, label: "Customer", href: "/dashboard", icon: User },
              { role: "warehouse_staff" as const, label: "Warehouse", href: "/warehouse/intake", icon: Layers },
              { role: "admin" as const, label: "Admin", href: "/admin", icon: ShieldCheck },
            ].map(({ role, label, href, icon: Icon }) => (
              <button
                key={role}
                type="button"
                disabled={busyRole !== null}
                onClick={() => handleDemoLogin(role, href)}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-[#e4e1d9] bg-[#faf9f6] px-2 py-3 text-xs font-semibold text-[#0f223d] transition hover:border-[#d95d24] hover:bg-orange-50/50"
              >
                <Icon className="h-4 w-4 text-[#d95d24]" />
                {busyRole === role ? "…" : label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[#5b6472]">
          New shopper?{" "}
          <Link href="/register" className="font-semibold text-[#d95d24] hover:underline">
            Get your free US Suite Address
          </Link>
        </p>
      </div>
    </div>
  );
}
