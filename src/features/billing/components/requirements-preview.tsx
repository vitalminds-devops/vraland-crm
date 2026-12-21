import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

/** The contact's required documents on the bill: a check for each one with a file attached. */
export function RequirementsPreview({
  contactId,
  requirements,
}: {
  contactId: string;
  requirements: readonly { id: string; label: string; documentId: string | null }[];
}) {
  const submitted = requirements.filter((item) => item.documentId).length;
  return (
    <Panel
      title="Documents"
      meta={`${submitted} of ${requirements.length} submitted`}
      actions={
        <Link
          href={`/contacts/${contactId}/documents`}
          className="text-xs font-medium text-primary hover:underline"
        >
          Open
        </Link>
      }
      flush
    >
      <ul className="divide-y divide-border/40 text-[13px]">
        {requirements.map((item) => (
          <li key={item.id} className="flex items-center gap-2.5 px-4 py-2.5">
            {item.documentId ? (
              <Check aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
            ) : (
              <Circle aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/50" />
            )}
            <span
              className={cn("min-w-0 flex-1 truncate", !item.documentId && "text-muted-foreground")}
            >
              {item.label}
            </span>
            <span className="sr-only">{item.documentId ? "Submitted" : "Not submitted"}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
