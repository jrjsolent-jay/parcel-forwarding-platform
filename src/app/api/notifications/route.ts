import { NextResponse } from "next/server";
import {
  getActiveSessionContext,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/data/store";

export async function GET() {
  const session = await getActiveSessionContext();
  const notifications = listNotifications(session.userId);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(request: Request) {
  const session = await getActiveSessionContext();
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    markAll?: boolean;
  } | null;

  if (body?.markAll) {
    markAllNotificationsRead(session.userId);
  } else if (body?.id) {
    markNotificationRead(body.id, session.userId);
  }
  const notifications = listNotifications(session.userId);
  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
}
