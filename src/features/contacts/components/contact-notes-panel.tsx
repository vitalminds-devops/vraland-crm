import { Panel } from "@/components/ui/panel";
import { formatDateTime } from "../lib/helpers";
import { NoteForm } from "./note-form";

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
  notes: readonly { id: string; note: string; authorFirstName: string | null; createdAt: Date }[];
}) {
  return (
    <Panel title="Notes">
      {canUpdate && <NoteForm contactId={contactId} />}
      <div className={canUpdate ? "mt-4 space-y-3" : "space-y-3"}>
        {intro && <p className="whitespace-pre-wrap text-[13px]">{intro}</p>}
        <ul className="divide-y divide-border/40">
          {notes.map((n) => (
            <li key={n.id} className="py-2.5 first:pt-0">
              <p className="text-[13px] whitespace-pre-wrap">{n.note}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                {n.authorFirstName || "System"} · {formatDateTime(n.createdAt)}
              </p>
            </li>
          ))}
        </ul>
        {!intro && !notes.length && (
          <p className="text-center text-[13px] text-muted-foreground">No notes yet.</p>
        )}
      </div>
    </Panel>
  );
}
