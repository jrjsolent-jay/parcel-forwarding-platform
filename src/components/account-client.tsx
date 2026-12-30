"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Check, ShieldCheck } from "lucide-react";
import type { Profile } from "@/lib/domain/types";

export function AccountClient({
  initialProfile,
  isDemo,
}: {
  initialProfile: Profile;
  isDemo: boolean;
}) {
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone }),
      });
      if (res.ok) {
        setMessage("Profile saved successfully.");
      } else {
        setMessage("Unable to update profile.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Manage your customer profile, suite credentials, and Philippine delivery addresses.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="card-surface space-y-4 p-6 lg:col-span-2">
          <h2 className="text-base font-bold text-[#0f223d]">Personal Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Email (Read-only)</label>
              <input
                readOnly
                value={initialProfile.email}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#f2f0ea] px-3 py-2 text-sm text-[#5b6472]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Philippine Mobile (+63)
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Assigned Suite ID</label>
              <input
                readOnly
                value={initialProfile.suiteId}
                className="mt-1 w-full rounded-lg border border-[#d95d24]/30 bg-orange-50/50 px-3 py-2 font-mono text-sm font-bold text-[#be4d1a]"
              />
            </div>
          </div>

          {message && (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <Check className="h-3.5 w-3.5" />
              {message}
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-lg bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d3659]"
            >
              {busy ? "Saving…" : "Save Profile"}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          <div className="card-surface p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0f223d]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Session &amp; Role
            </div>
            <div className="mt-2 space-y-1 text-xs text-[#5b6472]">
              <div>
                Role:{" "}
                <strong className="font-mono text-[#0f223d] uppercase">
                  {initialProfile.role.replace("_", " ")}
                </strong>
              </div>
              <div>
                Auth Mode:{" "}
                <strong className="text-[#0f223d]">
                  {isDemo ? "Demo Fallback (Cookie Switcher)" : "Supabase Auth (Live)"}
                </strong>
              </div>
            </div>
            <Link
              href="/login"
              className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-[#e4e1d9] px-3 py-2 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
            >
              Switch / Sign In Account
            </Link>
          </div>

          <Link
            href="/dashboard/addresses"
            className="card-surface flex items-center justify-between p-5 transition hover:border-[#d95d24]"
          >
            <div>
              <div className="text-sm font-bold text-[#0f223d]">PH Address Book</div>
              <div className="text-xs text-[#5b6472]">
                {initialProfile.savedPhAddresses.length} saved address(es)
              </div>
            </div>
            <BookOpen className="h-5 w-5 text-[#d95d24]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
