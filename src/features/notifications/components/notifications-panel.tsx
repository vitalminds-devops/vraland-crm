"use client";

import { useState } from "react";
import { Panel } from "@/components/ui/panel";
import { ToolbarSearch } from "@/components/ui/toolbar-helpers";
import type { NotificationItem } from "../lib/notifications";
import { NotificationText, useNotificationReads } from "./notification-row";

/** The Notifications page: every notification, with Mark all read. */
export function NotificationsPanel({ items, today }: { items: NotificationItem[]; today: string }) {
  const { isRead, unread, markRead, open } = useNotificationReads(items);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const shown = term
    ? items.filter((item) =>
        [item.subject, item.lead, item.detail].join(" ").toLowerCase().includes(term),
      )
    : items;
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
        <>
          {items.length > 5 && (
            <div className="border-b border-border/40 px-4 py-3">
              <ToolbarSearch
                value={query}
                onValueChange={setQuery}
                placeholder="Search notifications"
                aria-label="Search notifications"
              />
            </div>
          )}
          {term && !shown.length && (
            <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
              Nothing matches.
            </p>
          )}
          <ul className="divide-y divide-border/40">
            {shown.map((item) => (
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
        </>
      )}
    </Panel>
  );
}
