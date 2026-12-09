import { Download, Eye } from "lucide-react";
import type { ReactNode } from "react";
import { ListRow, RowList } from "@/components/common/list-row";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { calendarDate, peso } from "@/features/billing/lib/format";
import { paymentMethodLabels } from "@/features/billing/schemas/billing.schema";
import type { listReceipts } from "../queries/receipt.queries";

/**
 * Letters of intent, one per AR, newest first: each filled from its AR, to view or download.
 * Without an LOI template there is nothing to fill, so the rows wait for one.
 */
export function LoiList({
  receipts,
  hasTemplate,
  templates,
}: {
  receipts: Awaited<ReturnType<typeof listReceipts>>;
  hasTemplate: boolean;
  /** The LOI template's button, in the header. */
  templates?: ReactNode;
}) {
  return (
    <Panel
      title="Letters of intent"
      meta={receipts.length ? String(receipts.length) : undefined}
      actions={templates}
    >
      {!hasTemplate && (
        <p className="mb-3 text-[13px] text-muted-foreground">
          Upload the LOI template under Templates to make letters.
        </p>
      )}
      {receipts.length ? (
        <RowList>
          {receipts.map((receipt) => (
            <ListRow
              key={receipt.id}
              href={`/contacts/${receipt.contactId}`}
              label={`Open ${receipt.buyerName}`}
              title={receipt.buyerName}
              meta={[
                peso(receipt.amount),
                calendarDate(receipt.paidOn),
                paymentMethodLabels[receipt.method as keyof typeof paymentMethodLabels] ??
                  receipt.method,
              ]}
              actions={
                hasTemplate && (
                  <div className="flex items-center gap-1">
                    <ButtonLink
                      href={`/paperwork/receipts/${receipt.id}?doc=loi`}
                      variant="secondary"
                      size="sm"
                      className="gap-1.5"
                    >
                      <Eye aria-hidden="true" className="size-3.5" />
                      View
                    </ButtonLink>
                    <a
                      href={`/api/receipts/${receipt.id}/loi`}
                      download
                      aria-label={`Download the LOI for ${receipt.buyerName}`}
                      title="Download LOI"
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
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">
          No ARs yet. Each buyer&apos;s LOI is made from their AR.
        </p>
      )}
    </Panel>
  );
}
