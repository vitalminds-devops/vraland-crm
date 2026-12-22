import { Pin } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { formatDateTime } from "../lib/helpers";
import { NoteForm } from "./note-form";

/** Sticky-note colours, taken in turn so neighbouring notes differ; soft in dark mode too. */
const stickyTones = [
  "bg-amber-100 text-amber-950 dark:bg-amber-400/15 dark:text-amber-100",
  "bg-sky-100 text-sky-950 dark:bg-sky-400/15 dark:text-sky-100",
  "bg-emerald-100 text-emerald-950 dark:bg-emerald-400/15 dark:text-emerald-100",
  "bg-rose-100 text-rose-950 dark:bg-rose-400/15 dark:text-rose-100",
  "bg-violet-100 text-violet-950 dark:bg-violet-400/15 dark:text-violet-100",
];
// A slight, fixed tilt per note, so the board looks pinned up without moving between visits.
const tilts = ["-rotate-1", "rotate-1", "rotate-0", "-rotate-[0.5deg]", "rotate-[0.5deg]"];

function Sticky({
  index,
  body,
  footer,
  pinned,
}: {
  index: number;
  body: string;
  footer: string;
  pinned?: boolean;
}) {
  return (
    <li
      className={cn(
        "relative flex min-h-32 flex-col rounded-md p-4 shadow-[0_2px_6px_-2px_rgb(0_0_0/0.18)] transition-transform motion-safe:hover:rotate-0 motion-safe:hover:-translate-y-0.5",
        stickyTones[index % stickyTones.length],
        tilts[index % tilts.length],
      )}
    >
      {pinned && <Pin aria-label="Pinned" className="absolute top-2 right-2 size-3.5 opacity-60" />}
      <p className="flex-1 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap">{body}</p>
      <p className="mt-3 text-[11.5px] opacity-70">{footer}</p>
    </li>
  );
}

/** The contact's notes as a board of sticky notes, newest first, with the add box on top. */
export function ContactNotesPanel({
  contactId,
  canUpdate,
  intro,
  notes,
}: {
  contactId: string;
  canUpdate: boolean;
  /** The note typed on the contact itself. */
  intro: string | null;
  notes: readonly {
    id: string;
    note: string;
    isPinned?: boolean;
    authorFirstName: string | null;
    createdAt: Date;
  }[];
}) {
  const count = notes.length + (intro ? 1 : 0);
  return (
    <Panel title="Notes" meta={count ? String(count) : undefined}>
      {canUpdate && <NoteForm contactId={contactId} />}
      {count ? (
        <ul
          className={cn(
            "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
            canUpdate && "mt-5",
          )}
        >
          {notes.map((n, index) => (
            <Sticky
              key={n.id}
              index={index}
              body={n.note}
              pinned={n.isPinned}
              footer={`${n.authorFirstName || "System"} · ${formatDateTime(n.createdAt)}`}
            />
          ))}
          {intro && <Sticky index={notes.length} body={intro} footer="Added with the contact" />}
        </ul>
      ) : (
        <p className={cn("text-center text-[13px] text-muted-foreground", canUpdate && "mt-4")}>
          No notes yet.
        </p>
      )}
    </Panel>
  );
}
