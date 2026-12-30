"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

export function NotificationBellLink({ compact = false }: { compact?: boolean }) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { unreadCount?: number } | null) => {
        if (mounted && data && typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  if (compact) {
    return (
      <Link
        href="/dashboard/notifications"
        aria-label="Notifications"
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e4e1d9] bg-white text-[#0f223d]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d95d24] px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link
      href="/dashboard/notifications"
      className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-[#3d4654] transition hover:bg-[#f2f0ea] hover:text-[#0f223d]"
    >
      <span className="flex items-center gap-2.5">
        <Bell className="h-4 w-4 text-[#7c8594]" />
        Notifications
      </span>
      {unreadCount > 0 && (
        <span className="rounded-full bg-[#d95d24] px-1.5 py-0.5 text-[10px] font-bold text-white">
          {unreadCount}
        </span>
      )}
    </Link>
  );
}
