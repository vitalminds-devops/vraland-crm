"use client";

import { useState, type ReactNode } from "react";
import type { DotBadgeTone } from "@/components/ui/dot-badge";
import { cn } from "@/lib/utils/cn";
import { TIMELINE_VISIBLE, timelineDay, timelineTime } from "@/lib/utils/timeline";

export type TimelineTone = DotBadgeTone;

const toneText: Record<TimelineTone, string> = {
  green: "text-emerald-600 dark:text-emerald-400",
  emerald: "text-emerald-600 dark:text-emerald-400",
  orange: "text-orange-600 dark:text-orange-400",
  brand: "text-brand-4 dark:text-sky-400",
  amber: "text-amber-600 dark:text-amber-400",
  red: "text-red-600 dark:text-red-400",
  blue: "text-brand-4 dark:text-sky-400",
  purple: "text-primary",
  gray: "text-muted-foreground",
};

export type TimelineEntry = {
  id: string | number;
  at: Date | string;
  /** A small icon in the entry's marker on the line. */
  icon: ReactNode;
  tone?: TimelineTone;
  /** The sentence: "Moved back to Leads". Colour its verb with `TimelineVerb`. */
  title: ReactNode;
  /** The muted line under it: who, and anything else worth knowing. */
  meta?: ReactNode;
  /** A note someone wrote, shown in a soft box. */
  note?: string | null;
  /** More under the entry, such as the fields a change touched. */
  children?: ReactNode;
};

/** The coloured verb at the start of a timeline sentence ("Moved back"). */
export function TimelineVerb({
  tone = "gray",
  children,
}: {
  tone?: TimelineTone;
  children: ReactNode;
}) {
  return <span className={toneText[tone]}>{children}</span>;
}

/**
 * Every log in the app: date and time down the left, a line with a marker per entry, the entry as
 * a sentence, its details and any note. Newest first; older entries wait behind "Show N earlier".
 */
export function Timeline({
  entries,
  noun = "entries",
  visible = TIMELINE_VISIBLE,
  className,
}: {
  entries: TimelineEntry[];
  /** What "Show N earlier …" counts: "changes", "entries". */
  noun?: string;
  /** Show every entry at once when null, such as on a paged log. */
  visible?: number | null;
  className?: string;
}) {
  const [all, setAll] = useState(false);
  const shown = all || visible === null ? entries : entries.slice(0, visible);
  const hidden = entries.length - shown.length;

  return (
    <div className={className}>
      <ol className="relative px-4 py-3">
        {/* The line runs through the marker column, from the first marker to the last. */}
        <span
          aria-hidden="true"
          className="absolute top-6 bottom-6 left-[calc(1rem+3.5rem+0.75rem+0.875rem)] w-px -translate-x-1/2 bg-border"
        />
        {shown.map((entry) => {
          const tone = entry.tone ?? "gray";
          return (
            <li
              key={entry.id}
              className="relative grid grid-cols-[3.5rem_1.75rem_minmax(0,1fr)] gap-x-3 py-2.5"
            >
              <time
                dateTime={new Date(entry.at).toISOString()}
                className="pt-1 text-right tabular-nums"
              >
                <span className="block text-[13px] font-medium text-foreground">
                  {timelineDay(entry.at)}
                </span>
                <span className="block text-[12px] text-muted-foreground">
                  {timelineTime(entry.at)}
                </span>
              </time>
              <span
                aria-hidden="true"
                className={cn(
                  "relative z-10 mt-0.5 grid size-7 place-items-center rounded-full border border-border bg-card [&>svg]:size-3.5",
                  toneText[tone],
                )}
              >
                {entry.icon}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-[14px] leading-6 text-foreground">{entry.title}</p>
                {entry.meta && (
                  <p className="text-[13px] leading-5 text-muted-foreground">{entry.meta}</p>
                )}
                {entry.note && (
                  <p className="mt-2 rounded-lg bg-muted/60 px-3 py-2 text-[13px] whitespace-pre-line text-foreground">
                    {entry.note}
                  </p>
                )}
                {entry.children}
              </div>
            </li>
          );
        })}
      </ol>
      {hidden > 0 && (
        <div className="border-t border-border/40 py-2.5 text-center">
          <button
            type="button"
            onClick={() => setAll(true)}
            className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Show {hidden} earlier {noun}
          </button>
        </div>
      )}
    </div>
  );
}
