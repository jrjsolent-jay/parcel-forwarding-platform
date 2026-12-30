"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Mail } from "lucide-react";
import type { EmailOutboxEntry, NotificationItem } from "@/lib/domain/types";

export function NotificationsClient({
  initialNotifications,
  emailOutbox,
  isAdmin,
}: {
  initialNotifications: NotificationItem[];
  emailOutbox: EmailOutboxEntry[];
  isAdmin: boolean;
}) {
  const [items, setItems] = useState<NotificationItem[]>(initialNotifications);

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    }
  }

  async function markOneRead(id: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
    }
  }

  const unread = items.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
            Notifications &amp; Activity Center
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Automated alerts for arrivals, storage expiry warnings, packing savings, payments, and PH customs updates.
          </p>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
          >
            <CheckCheck className="h-4 w-4 text-emerald-600" />
            Mark All Read ({unread})
          </button>
        )}
      </div>

      <div className="card-surface divide-y divide-[#e4e1d9] overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5b6472]">
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-3 px-5 py-4 ${
                n.isRead ? "bg-white" : "bg-orange-50/35"
              }`}
            >
              <div className="flex min-w-0 flex-1 gap-3">
                <Bell
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    n.isRead ? "text-[#7c8594]" : "text-[#d95d24]"
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#0f223d]">
                      {n.title}
                    </span>
                    {!n.isRead && (
                      <span className="rounded-full bg-[#d95d24] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                        New
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#5b6472]">{n.body}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#7c8594]">
                    <span className="font-mono">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                    {n.href && (
                      <Link
                        href={n.href}
                        className="font-semibold text-[#0e7490] hover:underline"
                      >
                        Open →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markOneRead(n.id)}
                  className="cursor-pointer rounded border border-[#e4e1d9] px-2 py-1 text-[11px] font-semibold text-[#3d4654] hover:bg-white"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {isAdmin && (
        <div className="card-surface overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#e4e1d9] px-5 py-4">
            <Mail className="h-4 w-4 text-[#0e7490]" />
            <h2 className="text-base font-bold text-[#0f223d]">
              Transactional Email Outbox Log ({emailOutbox.length})
            </h2>
          </div>
          <div className="divide-y divide-[#e4e1d9]">
            {emailOutbox.map((e) => (
              <div key={e.id} className="px-5 py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0f223d]">{e.subject}</span>
                  <span className="rounded bg-[#f2f0ea] px-2 py-0.5 font-mono text-[10px] font-bold">
                    {e.provider} · {e.status}
                  </span>
                </div>
                <div className="mt-0.5 text-[#5b6472]">
                  To: <strong>{e.toEmail}</strong> · Template:{" "}
                  <code>{e.templateName}</code>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-[#7c8594]">
                  {e.htmlPreview}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
