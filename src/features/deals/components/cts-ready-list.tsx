import { FileDown } from "lucide-react";
import type { ReactNode } from "react";
import { ListRow, RowList } from "@/components/common/list-row";
import { ListToolbar } from "@/components/common/list-toolbar";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { listCtsReady } from "../queries/cts-ready.queries";

/** The billed opportunities whose CTS can be generated now. */
export function CtsReadyList({
  rows,
  search,
  templates,
}: {
  rows: Awaited<ReturnType<typeof listCtsReady>>;
  search: string | undefined;
  /** The CTS templates' button, in the header. */
  templates?: ReactNode;
}) {
  return (
    <Panel
      title="Generate CTS"
      meta={rows.length ? String(rows.length) : undefined}
      actions={templates}
    >
      <ListToolbar
        keep={{ tab: "cts" }}
        search={{
          value: search,
          label: "Search opportunities",
          placeholder: "Search by title or code",
        }}
      />
      {rows.length ? (
        <div className="mt-3">
          <RowList>
            {rows.map((row) => (
              <ListRow
                key={row.id}
                href={`/deals/${row.id}`}
                label={`Open ${row.title}`}
                title={row.title}
                meta={[row.dealCode, row.developmentName, row.stageName]}
                actions={
                  <ButtonLink
                    href={`/deals/${row.id}/cts`}
                    variant="secondary"
                    size="sm"
                    className="gap-1.5"
                  >
                    <FileDown aria-hidden="true" className="size-3.5" />
                    Generate CTS
                  </ButtonLink>
                }
              />
            ))}
          </RowList>
        </div>
      ) : (
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          {search ? "No opportunities match." : "No billed opportunity has a CTS template yet."}
        </p>
      )}
    </Panel>
  );
}
