/** Show this many people; the chart is a glance, the full list is on the report. */
const SHOWN = 10;

/**
 * People ranked by one amount, largest first, as bars on one scale with the amount beside each.
 * People with nothing are left out.
 */
export function RankBars({
  rows,
  format,
  empty,
}: {
  rows: readonly { id: string; name: string; value: number }[];
  format: (value: number) => string;
  empty: string;
}) {
  const shown = rows
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, SHOWN);
  if (!shown.length)
    return <p className="py-10 text-center text-[13px] text-muted-foreground">{empty}</p>;
  const top = shown[0].value;
  return (
    <ul className="grid gap-2.5">
      {shown.map((row) => (
        <li
          key={row.id}
          className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3"
        >
          <span className="truncate text-[13px] font-medium">{row.name}</span>
          <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.max(3, (row.value / top) * 100)}%` }}
            />
          </span>
          <span className="text-right text-[13px] font-semibold tabular-nums">
            {format(row.value)}
          </span>
        </li>
      ))}
    </ul>
  );
}
