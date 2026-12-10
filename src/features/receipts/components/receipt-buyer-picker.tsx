import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatContactName } from "@/features/contacts/lib/helpers";
import type { listContacts } from "@/features/contacts/queries/contact.queries";
import { cn } from "@/lib/utils/cn";

type Buyer = Awaited<ReturnType<typeof listContacts>>["rows"][number];

/** Opportunity before Leads: an AR goes on the opportunity first (see receiptDeal). */
const stageRank = (stage: string | null) => (stage?.toLowerCase() === "opportunity" ? 0 : 1);

/**
 * New AR's Buyer step, inside its dialog: contacts at Opportunity or Leads, Opportunity first,
 * narrowed by a search. Picking one opens the Payment step; a missing buyer is added as a contact.
 */
export function ReceiptBuyerPicker({
  found,
  search,
  canCreate,
}: {
  found: Awaited<ReturnType<typeof listContacts>>;
  search: string | undefined;
  canCreate: boolean;
}) {
  const buyers = [...found.rows].sort(
    (a: Buyer, b: Buyer) => stageRank(a.pipelineStage) - stageRank(b.pipelineStage),
  );
  return (
    <div className="mt-4">
      <ol className="-mx-5 flex gap-5 border-b border-border/60 px-5 pb-3 text-[14px]">
        <li aria-current="step" className="font-semibold">
          1 Buyer
        </li>
        <li className="text-muted-foreground">2 Payment</li>
      </ol>
      <form action="/paperwork" className="relative mt-4">
        <input type="hidden" name="tab" value="ar" />
        <input type="hidden" name="new" value="1" />
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          name="buyer"
          defaultValue={search}
          aria-label="Search buyers"
          placeholder="Search buyer by name, email or phone"
          className="h-10 w-full rounded-md border border-input bg-background pr-3 pl-9 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </form>
      <p className="mt-3 text-[12.5px] text-muted-foreground">Opportunity first</p>
      {buyers.length ? (
        <ul className="-mx-5 mt-2 max-h-[22rem] divide-y divide-border/40 overflow-y-auto border-y border-border/40">
          {buyers.map((contact) => {
            const agent = [contact.assignedFirstName, contact.assignedLastName]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={contact.id}>
                <Link
                  href={`/paperwork?tab=ar&contact=${contact.id}`}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">
                      {formatContactName(contact)}
                    </span>
                    <span className="block truncate text-[12.5px] text-muted-foreground">
                      {[contact.pipelineStage, agent && `Agent: ${agent}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-8 text-center text-[13px] text-muted-foreground">
          {search ? "No buyers match." : "No buyers at Opportunity or Leads."}
        </p>
      )}
      {found.total > found.rows.length && (
        <p className="mt-2 text-center text-[12.5px] text-muted-foreground">
          Showing {found.rows.length} of {found.total.toLocaleString()}. Search to find others.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {canCreate ? (
          <p className="text-[13px] text-muted-foreground">
            Buyer not listed?{" "}
            <Link
              href="/contacts/new?returnTo=receipt"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Add contact
            </Link>
          </p>
        ) : (
          <span />
        )}
        <Link href="/paperwork?tab=ar" className={cn(buttonVariants({ variant: "secondary" }))}>
          Cancel
        </Link>
      </div>
    </div>
  );
}
