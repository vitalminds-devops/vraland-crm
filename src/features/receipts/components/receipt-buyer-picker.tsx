import { ChevronRight, Download, Eye } from "lucide-react";
import type { ReactNode } from "react";
import { ListRow, RowList } from "@/components/common/list-row";
import { ListToolbar } from "@/components/common/list-toolbar";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { formatContactName } from "@/features/contacts/lib/helpers";
import type { listContacts } from "@/features/contacts/queries/contact.queries";

/**
 * Generate AR's first step: the newest contacts with an opportunity at Leads or Opportunity,
 * narrowed by a search, or a new contact.
 */
export function ReceiptBuyerPicker({
  found,
  search,
  canCreate,
  templates,
  latestReceipt,
}: {
  found: Awaited<ReturnType<typeof listContacts>>;
  search: string | undefined;
  canCreate: boolean;
  /** The AR template's button, beside New contact. */
  templates?: ReactNode;
  /** Each listed buyer's latest AR, by contact, to view or download from their row. */
  latestReceipt: Record<string, string>;
}) {
  return (
    <Panel
      title="Generate AR"
      meta="Pick the buyer"
      actions={
        <div className="flex items-center gap-2">
          {templates}
          {canCreate && (
            <ButtonLink href="/contacts/new?returnTo=receipt" variant="secondary" size="sm">
              New contact
            </ButtonLink>
          )}
        </div>
      }
    >
      <ListToolbar
        keep={{ tab: "ar" }}
        search={{
          value: search,
          label: "Search buyers",
          placeholder: "Search by name or email",
        }}
      />
      {found.rows.length ? (
        <div className="mt-3">
          <RowList
            footer={
              found.total > found.rows.length
                ? `Showing ${found.rows.length} of ${found.total.toLocaleString()}. Search to find others.`
                : undefined
            }
          >
            {found.rows.map((contact) => (
              <ListRow
                key={contact.id}
                href={`/paperwork?tab=ar&contact=${contact.id}`}
                label={`Use ${formatContactName(contact)}`}
                title={formatContactName(contact)}
                meta={[
                  contact.pipelineStage,
                  [contact.assignedFirstName, contact.assignedLastName].filter(Boolean).join(" "),
                  contact.email ?? contact.mobilePhone1,
                ]}
                aside={<ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />}
                actions={
                  latestReceipt[contact.id] && (
                    <div className="flex items-center gap-1">
                      <ButtonLink
                        href={`/paperwork/receipts/${latestReceipt[contact.id]}`}
                        variant="secondary"
                        size="sm"
                        className="gap-1.5"
                      >
                        <Eye aria-hidden="true" className="size-3.5" />
                        View
                      </ButtonLink>
                      <a
                        href={`/api/receipts/${latestReceipt[contact.id]}`}
                        download
                        aria-label={`Download the AR for ${formatContactName(contact)}`}
                        title="Download AR"
                        className={buttonVariants({
                          variant: "ghost",
                          size: "sm",
                          className: "size-8 p-0",
                        })}
                      >
                        <Download aria-hidden="true" className="size-4" />
                      </a>
                    </div>
                  )
                }
              />
            ))}
          </RowList>
        </div>
      ) : (
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          {search ? "No buyers match." : "No buyers yet."}
        </p>
      )}
    </Panel>
  );
}
