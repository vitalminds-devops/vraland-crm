"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatAmount, formatMoneyShort } from "@/lib/utils/money";

/** One person on a chart; `color` keeps them the same colour on every chart. */
export type PersonPoint = { id: string; name: string; value: number; color: string };

const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 };
const tooltipStyle = {
  background: "var(--card)",
  borderColor: "var(--border)",
  borderRadius: 8,
  color: "var(--foreground)",
  fontSize: 12,
};
const firstName = (name: string) => name.split(" ")[0] ?? name;

/** The top `limit` people with something, largest first. */
const top = <T extends { value: number }>(rows: readonly T[], limit = 10) =>
  rows
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);

function Empty() {
  return (
    <div className="grid h-64 place-items-center text-sm text-muted-foreground">
      Nothing in this period.
    </div>
  );
}

/** Each person's share of a total as a donut, with the people and their share listed beside it. */
export function ShareDonut({
  rows,
  currency,
  label,
}: {
  rows: readonly PersonPoint[];
  currency: string;
  label: string;
}) {
  const data = top(rows, 8);
  if (!data.length) return <Empty />;
  const total = data.reduce((sum, row) => sum + row.value, 0);
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="relative h-60" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="58%"
              outerRadius="90%"
              paddingAngle={2}
              stroke="var(--card)"
              isAnimationActive={false}
            >
              {data.map((row) => (
                <Cell key={row.id} fill={row.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatAmount(Number(value), currency) ?? ""}
              contentStyle={tooltipStyle}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* The total in the hole. */}
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="text-[11px] text-muted-foreground">Total</span>
          <span className="text-[15px] font-semibold tabular-nums">
            {formatMoneyShort(total, currency)}
          </span>
        </div>
      </div>
      <ul className="grid gap-1.5 text-[13px]">
        {data.map((row) => (
          <li key={row.id} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: row.color }}
            />
            <span className="min-w-0 flex-1 truncate">{row.name}</span>
            <span className="text-muted-foreground tabular-nums">
              {Math.round((row.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Two counts side by side per person (units and parking), as grouped columns. */
export function PairedColumns({
  rows,
  series,
}: {
  rows: readonly { id: string; name: string; first: number; second: number }[];
  /** The two series' names and colours. */
  series: [{ name: string; color: string }, { name: string; color: string }];
}) {
  const data = top(
    rows.map((row) => ({ ...row, value: row.first + row.second })),
    8,
  ).map((row) => ({ ...row, short: firstName(row.name) }));
  if (!data.length) return <Empty />;
  return (
    <div className="h-64" role="img" aria-label={`${series[0].name} and ${series[1].name}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="short" tickLine={false} axisLine={false} tick={axisTick} interval={0} />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={32}
            tick={axisTick}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "var(--muted)" }}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ""}
          />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="first"
            name={series[0].name}
            fill={series[0].color}
            radius={[4, 4, 0, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
          <Bar
            dataKey="second"
            name={series[1].name}
            fill={series[1].color}
            radius={[4, 4, 0, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** People as upright columns in their own colours, the amount on top of each. */
export function PeopleColumns({
  rows,
  currency,
  label,
}: {
  rows: readonly PersonPoint[];
  currency: string;
  label: string;
}) {
  const data = top(rows, 8).map((row) => ({ ...row, short: firstName(row.name) }));
  if (!data.length) return <Empty />;
  const money = (value: unknown) => formatMoneyShort(Number(value), currency) ?? "";
  return (
    <div className="h-64" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="short" tickLine={false} axisLine={false} tick={axisTick} interval={0} />
          <YAxis
            tickFormatter={money}
            tickLine={false}
            axisLine={false}
            width={64}
            tick={axisTick}
          />
          <Tooltip
            formatter={(value) => formatAmount(Number(value), currency) ?? ""}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ""}
            contentStyle={tooltipStyle}
            cursor={{ fill: "var(--muted)" }}
          />
          <Bar
            dataKey="value"
            name={label}
            radius={[6, 6, 0, 0]}
            maxBarSize={44}
            isAnimationActive={false}
          >
            {data.map((row) => (
              <Cell key={row.id} fill={row.color} />
            ))}
            <LabelList
              dataKey="value"
              position="top"
              formatter={money}
              style={{ fill: "var(--foreground)", fontSize: 11 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
