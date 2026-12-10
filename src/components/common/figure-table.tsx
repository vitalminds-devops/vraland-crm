import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type FigureRow = {
  key: string;
  /** "group" is a heading over the lines below it; "subtotal" and "total" sum them up. */
  tone?: "line" | "group" | "subtotal" | "total";
  label: ReactNode;
  /** A muted line under the label, such as the unit type or the line's terms. */
  detail?: ReactNode;
  /** A group's colour, on its heading and subtotal, so each kind is easy to find. */
  accent?: keyof typeof accents;
  /** One per column; null shows a dash, undefined leaves the cell blank. */
  values?: readonly (ReactNode | null | undefined)[];
};

const accents = {
  violet: {
    group: "border-l-2 border-primary bg-primary/10 text-primary",
    subtotal: "bg-primary/5",
  },
  amber: {
    group: "border-l-2 border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    subtotal: "bg-amber-500/5",
  },
  sky: {
    group: "border-l-2 border-sky-500 bg-sky-500/10 text-sky-800 dark:text-sky-300",
    subtotal: "bg-sky-500/5",
  },
} as const;

/**
 * Money laid out as a table: a row per item with a value per column, and subtotals and a total.
 * Wide enough, the columns line up under their headings; narrower (a side column, a phone), each
 * row lists its values under its label, each named by its column.
 */
export function FigureTable({
  columns,
  rows,
  label,
}: {
  columns: readonly string[];
  rows: readonly FigureRow[];
  /** What the table holds, for screen readers. */
  label: string;
}) {
  const grid = {
    gridTemplateColumns: `minmax(0, 1.6fr) repeat(${columns.length}, minmax(0, 1fr))`,
  };
  return (
    <div className="@container" role="table" aria-label={label}>
      <div
        role="row"
        className="hidden gap-3 border-b border-border/40 px-4 py-2 text-[12px] text-muted-foreground @min-[30rem]:grid"
        style={grid}
      >
        <span role="columnheader">Item</span>
        {columns.map((column) => (
          <span key={column} role="columnheader" className="text-right">
            {column}
          </span>
        ))}
      </div>
      <div className="divide-y divide-border/40">
        {rows.map((row) =>
          row.tone === "group" ? (
            <div
              key={row.key}
              role="row"
              className={cn(
                "px-4 py-1.5 text-[12px] font-semibold",
                row.accent ? accents[row.accent].group : "bg-muted/30 text-muted-foreground",
              )}
            >
              <span role="rowheader">{row.label}</span>
            </div>
          ) : (
            <div
              key={row.key}
              role="row"
              className={cn(
                "grid gap-x-3 gap-y-1 px-4 py-2.5 text-[13px] tabular-nums @min-[30rem]:items-baseline",
                row.tone === "subtotal" &&
                  cn("font-medium", row.accent ? accents[row.accent].subtotal : "bg-muted/15"),
                row.tone === "total" &&
                  "border-t-2 border-primary/30 bg-primary/5 text-[14px] font-semibold",
              )}
              style={grid}
            >
              <span role="rowheader" className="col-span-full min-w-0 @min-[30rem]:col-span-1">
                <span className="block break-words">{row.label}</span>
                {row.detail && (
                  <span className="block text-[12px] font-normal text-muted-foreground">
                    {row.detail}
                  </span>
                )}
              </span>
              {columns.map((column, index) => {
                const value = row.values?.[index];
                // A blank cell keeps the columns lined up, and drops out when they stack.
                if (value === undefined)
                  return <span key={column} role="cell" className="hidden @min-[30rem]:block" />;
                return (
                  <span
                    key={column}
                    role="cell"
                    className="col-span-full flex justify-between gap-3 @min-[30rem]:col-span-1 @min-[30rem]:block @min-[30rem]:text-right"
                  >
                    {/* Named by its column when the headings are hidden. */}
                    <span className="text-[12px] font-normal text-muted-foreground @min-[30rem]:sr-only">
                      {column}
                    </span>
                    <span
                      className={cn(
                        value === null && "text-muted-foreground",
                        // The last column is what each row comes to: a little bolder, the grand
                        // total in the brand colour.
                        value !== null && index === columns.length - 1 && "font-semibold",
                        value !== null &&
                          index === columns.length - 1 &&
                          row.tone === "total" &&
                          "text-primary",
                      )}
                    >
                      {value ?? "—"}
                    </span>
                  </span>
                );
              })}
            </div>
          ),
        )}
      </div>
    </div>
  );
}
