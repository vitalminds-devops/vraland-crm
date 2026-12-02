"use client";

import { Panel } from "@/components/ui/panel";
import type { NotificationItem } from "../lib/notifications";
import { NotificationText, useNotificationReads } from "./notification-row";

/** The Notifications page: every notification, with Mark all read. */
export function NotificationsPanel({ items, today }: { items: NotificationItem[]; today: string }) {
  const { isRead, unread, markRead, open } = useNotificationReads(items);
  return (
    <Panel
      title="Due soon"
      meta={unread.length ? `${unread.length} unread` : undefined}
      actions={
        unread.length > 0 && (
          <button
            type="button"
            onClick={() => markRead(unread.map((item) => item.key))}
            className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Mark all read
          </button>
        )
      }
      flush
    >
      {items.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-muted-foreground">
          You&apos;re all caught up.
        </p>
      ) : (
        <ul className="divide-y divide-border/40">
          {items.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => open(item)}
                className="flex w-full px-4 py-3.5 text-left transition-colors hover:bg-muted/30 focus-visible:bg-muted/40 focus-visible:outline-none"
              >
                <NotificationText item={item} read={isRead(item)} today={today} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
