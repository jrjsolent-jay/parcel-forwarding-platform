import {
  getActiveSessionContext,
  listEmailOutbox,
  listNotifications,
} from "@/lib/data/store";
import { NotificationsClient } from "@/components/notifications-client";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await getActiveSessionContext();
  const notifications = listNotifications(session.userId);
  const emailOutbox = listEmailOutbox();

  return (
    <NotificationsClient
      initialNotifications={notifications}
      emailOutbox={emailOutbox}
      isAdmin={session.role === "admin"}
    />
  );
}
