"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MENU_NOTIFICATIONS, type NotificationItem } from "../lib/notifications";
import { NotificationText, useNotificationReads } from "./notification-row";

const quietLink =
  "rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus:text-foreground focus:bg-transparent";

/** The header bell: payments, tasks and events due soon, with unread ones counted on the icon. */
export function NotificationBell({
  items,
  today,
}: {
  items: NotificationItem[];
  /** Manila's today, from the server, so "overdue" and "today" match the data. */
  today: string;
}) {
  const { isRead, unread, markRead, open } = useNotificationReads(items);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={unread.length ? `Notifications, ${unread.length} unread` : "Notifications"}
        className="relative grid size-11 place-items-center rounded-lg text-foreground/70 sm:size-9 sm:rounded-md sm:text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Bell aria-hidden="true" className="size-[1.375rem] sm:size-4" />
        {unread.length > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 grid h-4 sm:top-0.5 sm:right-0.5 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-background"
          >
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="flex w-[24rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl p-0"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 py-2.5 pr-3 pl-5">
          <p className="text-[15px] font-semibold">Notifications</p>
          {unread.length > 0 && (
            // A menu item, so the arrow keys reach it; it keeps the menu open.
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                markRead(unread.map((item) => item.key));
              }}
              className={quietLink}
            >
              Mark all read
            </DropdownMenuItem>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-muted-foreground">
            You&apos;re all caught up.
          </p>
        ) : (
          <div className="max-h-[min(28rem,70dvh)] divide-y divide-border/60 overflow-y-auto">
            {items.slice(0, MENU_NOTIFICATIONS).map((item) => (
              <DropdownMenuItem
                key={item.key}
                onSelect={() => open(item)}
                className="rounded-none py-3.5 pr-5 pl-5"
              >
                <NotificationText item={item} read={isRead(item)} today={today} />
              </DropdownMenuItem>
            ))}
          </div>
        )}
        <div className="flex justify-center border-t border-border/60 p-1.5">
          <DropdownMenuItem asChild className={quietLink}>
            <Link href="/notifications">View all</Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
