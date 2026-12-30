"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Layers, User } from "lucide-react";
import type { UserRole } from "@/lib/domain/types";

interface DemoRoleBannerProps {
  currentRole: UserRole;
  suiteId: string;
  isDemo: boolean;
}

const ROLES: { value: UserRole; label: string; href: string; icon: typeof User }[] = [
  { value: "customer", label: "Customer", href: "/dashboard", icon: User },
  {
    value: "warehouse_staff",
    label: "Warehouse",
    href: "/warehouse/intake",
    icon: Layers,
  },
  { value: "admin", label: "Admin", href: "/admin", icon: ShieldCheck },
];

export function DemoRoleBanner({
  currentRole,
  suiteId,
  isDemo,
}: DemoRoleBannerProps) {
  const router = useRouter();
  const [busyRole, setBusyRole] = useState<UserRole | null>(null);

  async function switchRole(role: UserRole, href: string) {
    setBusyRole(role);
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

  if (!isDemo) {
    return null;
  }

  return (
    <div className="border-b border-[#e4e1d9] bg-[#0f223d] px-4 py-2 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-200">
          <span className="inline-flex items-center rounded bg-[#d95d24] px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase">
            Demo Mode
          </span>
          <span className="hidden sm:inline">
            Supabase &amp; Stripe fallback active with live in-memory state · Suite{" "}
            <strong className="font-mono text-white">{suiteId}</strong>
          </span>
          <span className="sm:hidden font-mono text-white">{suiteId}</span>
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="Switch demo role">
          <span className="mr-1 hidden text-slate-400 md:inline">View as:</span>
          {ROLES.map(({ value, label, href, icon: Icon }) => {
            const active = currentRole === value;
            return (
              <button
                key={value}
                type="button"
                disabled={busyRole !== null}
                onClick={() => switchRole(value, href)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "bg-white text-[#0f223d]"
                    : "bg-white/10 text-slate-200 hover:bg-white/20"
                }`}
              >
                <Icon className="h-3 w-3" />
                {busyRole === value ? "..." : label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
