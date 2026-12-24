"use client";

import { formatAmount, formatMoneyShort } from "@/lib/utils/money";
import {
  Bar,
  Cell,
  Area,
  ComposedChart,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { reportMonth } from "../lib/report-metrics";

const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 };
const tooltipStyle = {
  background: "var(--card)",
  borderColor: "var(--border)",
  borderRadius: 8,
  color: "var(--foreground)",
  fontSize: 12,
};

export function SalesTrendChart({
  data,
  currency,
}: {
  data: { month: string; deals: number; value: number }[];
  currency: string;
}) {
  if (!data.length) return <ChartEmpty />;
  return (
    <div className="h-72" role="img" aria-label="Sales by month">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={axisTick}
            tickFormatter={reportMonth}
            minTickGap={24}
          />
          <YAxis
            yAxisId="value"
            tickFormatter={(value) => formatMoneyShort(Number(value), currency) ?? ""}
            tickLine={false}
            axisLine={false}
            width={70}
            tick={axisTick}
          />
          {/* How many sales, on its own scale on the right. */}
          <YAxis
            yAxisId="count"
            orientation="right"
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={32}
            tick={axisTick}
          />
          <Tooltip
            formatter={(value, name) =>
              name === "Sales"
                ? Number(value).toLocaleString()
                : (formatAmount(Number(value), currency) ?? "")
            }
            labelFormatter={(label) => reportMonth(String(label))}
            contentStyle={tooltipStyle}
          />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          {/* Drawn at once, so a printout never catches a bar half grown. */}
          <Bar
            yAxisId="value"
            dataKey="value"
            name="Sale value"
            fill="var(--chart-1)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
          <Line
            yAxisId="count"
            dataKey="deals"
            name="Sales"
            type="monotone"
            stroke="var(--chart-accent)"
            strokeWidth={2.5}
            dot={{ r: 3, fill: "var(--chart-accent)" }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForecastChart({
  data,
  currency,
}: {
  data: { month: string; gross: number; weighted: number }[];
  currency: string;
}) {
  if (!data.length) return <ChartEmpty />;
  return (
    <div
      className="h-72"
      role="img"
      aria-label="Total and probability-weighted pipeline values by expected close month"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 12, right: 8, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={axisTick}
            tickFormatter={reportMonth}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(value) => formatMoneyShort(Number(value), currency) ?? ""}
            tickLine={false}
            axisLine={false}
            width={70}
            tick={axisTick}
          />
          <Tooltip
            formatter={(value) => formatAmount(Number(value), currency) ?? ""}
            labelFormatter={(label) => reportMonth(String(label))}
            contentStyle={tooltipStyle}
          />
          <Legend />
          <Bar
            dataKey="gross"
            name="Total pipeline value"
            fill="color-mix(in oklab, var(--primary) 25%, var(--card))"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
          <Bar
            dataKey="weighted"
            name="Weighted sales forecast"
            fill="var(--brand-4)"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ArimaForecastChart({
  history,
  forecast,
  currency,
}: {
  history: { month: string; value: number }[];
  forecast: { month: string; value: number; lower: number; upper: number }[];
  currency: string;
}) {
  const last = history.at(-1);
  const data = [
    ...history.map((point) => ({
      month: point.month,
      actual: point.value,
      forecast: point === last ? point.value : null,
      interval: null,
    })),
    ...forecast.map((point) => ({
      month: point.month,
      actual: null,
      forecast: point.value,
      interval: [point.lower, point.upper],
    })),
  ];
  return (
    <div
      className="h-80"
      role="img"
      aria-label="Historical won sales and six-month ARIMA forecast with 95 percent prediction intervals"
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={axisTick}
            tickFormatter={reportMonth}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(value) => formatMoneyShort(Number(value), currency) ?? ""}
            tickLine={false}
            axisLine={false}
            width={80}
            tick={axisTick}
          />
          <Tooltip
            formatter={(value) =>
              Array.isArray(value)
                ? value.map((number) => formatAmount(Number(number), currency) ?? "").join(" – ")
                : (formatAmount(Number(value), currency) ?? "")
            }
            labelFormatter={(label) => reportMonth(String(label))}
            contentStyle={tooltipStyle}
          />
          <Legend />
          <Area
            type="linear"
            dataKey="interval"
            name="95% prediction interval"
            stroke="none"
            fill="var(--primary)"
            fillOpacity={0.12}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="actual"
            name="Won sales"
            stroke="var(--foreground)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="forecast"
            name="ARIMA forecast"
            stroke="var(--primary)"
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={{ r: 3 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartEmpty() {
  return (
    <div className="grid h-72 place-items-center text-sm text-muted-foreground">
      No data matches this date range and these filters.
    </div>
  );
}

/** The top ten people by one amount as a bar chart, largest at the top; nobody with nothing. */
export function PeopleChart({
  rows,
  currency,
  label,
  count = false,
}: {
  /** `color` keeps a person's colour the same on every chart. */
  rows: readonly { id: string; name: string; value: number; color: string }[];
  currency: string;
  /** What the bars are, for the tooltip and screen readers: "Sales value". */
  label: string;
  /** Plain numbers (units, parking) instead of money. */
  count?: boolean;
}) {
  const format = (value: number) =>
    count ? value.toLocaleString() : (formatMoneyShort(value, currency) ?? "");
  const data = rows
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);
  if (!data.length) return <ChartEmpty />;
  return (
    <div style={{ height: 48 + data.length * 34 }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            tickFormatter={(value) => format(Number(value))}
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={axisTick}
          />
          <YAxis
            type="category"
            dataKey="name"
            tickLine={false}
            axisLine={false}
            width={110}
            tick={axisTick}
          />
          <Tooltip
            formatter={(value) =>
              count ? Number(value).toLocaleString() : (formatAmount(Number(value), currency) ?? "")
            }
            contentStyle={tooltipStyle}
            cursor={{ fill: "var(--muted)" }}
          />
          <Bar
            dataKey="value"
            name={label}
            radius={[0, 4, 4, 0]}
            barSize={18}
            isAnimationActive={false}
          >
            {data.map((row) => (
              <Cell key={row.id} fill={row.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
