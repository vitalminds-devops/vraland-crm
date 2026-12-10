import { ListRow, RowList } from "@/components/common/list-row";
import { formatMoneyShort } from "@/lib/utils/money";
import type { RoleSalesRow } from "../lib/team-sales";

/** Sales and amount collected in the period, by team lead role (Broker, Network Partner, ...). */
export function TeamSalesPanel({
  rows,
  currency,
}: {
  rows: readonly RoleSalesRow[];
  currency: string;
}) {
  if (!rows.length)
    return <p className="text-center text-[13px] text-muted-foreground">No sales yet.</p>;
  return (
    <RowList>
      {rows.map((row) => (
        <ListRow
          key={row.role}
          title={row.role}
          meta={[row.people ? `${row.people} ${row.people === 1 ? "person" : "people"}` : null]}
          aside={
            <div className="flex gap-6 text-right tabular-nums">
              <div>
                <div className="text-[12px] text-muted-foreground">Sales</div>
                <div className="text-[14px] font-semibold">{row.sales.toLocaleString()}</div>
              </div>
              <div className="min-w-20">
                <div className="text-[12px] text-muted-foreground">Collected</div>
                <div className="text-[14px] font-semibold">
                  {formatMoneyShort(row.collected, currency)}
                </div>
              </div>
            </div>
          }
        />
      ))}
    </RowList>
  );
}
