"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { notify } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import { markNotificationsRead } from "../actions/notification.actions";
import { duePhrase, stamp, type NotificationItem } from "../lib/notifications";

/**
 * Which notifications are read, counting ones read on this screen at once (the server confirms on
 * the next refresh), and opening one: marks it read, then goes to it.
 */
export function useNotificationReads(items: NotificationItem[]) {
  const router = useRouter();
  const [readNow, setReadNow] = useState<ReadonlySet<string>>(new Set());
  const isRead = (item: NotificationItem) => item.read || readNow.has(item.key);
  const markRead = (keys: string[]) => {
    if (!keys.length) return;
    setReadNow((current) => new Set([...current, ...keys]));
    void markNotificationsRead({ keys }).then((result) => {
      if (!result.success) notify(result.error.message, "error");
      else router.refresh();
    });
  };
  return {
    isRead,
    unread: items.filter((item) => !isRead(item)),
    markRead,
    open: (item: NotificationItem) => {
      if (!isRead(item)) markRead([item.key]);
      router.push(item.href);
    },
  };
}

/** One notification as a sentence ("Meeting is 12 days overdue"), its details, and when. */
export function NotificationText({
  item,
  read,
  today,
}: {
  item: NotificationItem;
  read: boolean;
  today: string;
}) {
  const { verb, when, overdue } = duePhrase(item.kind, item.on, today);
  return (
    <span className="relative block w-full min-w-0 pl-5">
      {!read && (
        <span
          aria-hidden="true"
          className="absolute top-[0.45rem] left-0 size-2 rounded-full bg-brand-4"
        />
      )}
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[14px] leading-snug text-foreground">
          <span className="font-semibold">{item.subject}</span>
          {item.lead && <span className="text-muted-foreground"> {item.lead}</span>} {verb}{" "}
          <span className={overdue ? "text-red-600 dark:text-red-400" : "text-muted-foreground"}>
            {when}
          </span>
          {!read && <span className="sr-only">, unread</span>}
        </span>
        <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
          {stamp(item, today)}
        </span>
      </span>
      <span
        className={cn(
          "mt-0.5 block truncate text-[12.5px] text-muted-foreground",
          read && "opacity-80",
        )}
      >
        {item.detail}
      </span>
    </span>
  );
}
