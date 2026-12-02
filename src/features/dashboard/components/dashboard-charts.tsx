"use client";

import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatMoneyShort } from "@/lib/utils/money";

const chartRamp = Array.from({ length: 8 }, (_, index) => `var(--chart-${index + 1})`);

const revenueConfig = {
  closedSales: { label: "Won sales", color: "var(--brand-1)" },
  forecast: { label: "Forecast (probability-weighted)", color: "var(--brand-3)" },
} satisfies ChartConfig;

const stageConfig = { value: { label: "Opportunities" } } satisfies ChartConfig;

export function RevenueChart({
  data,
  currency,
}: {
  data: { month: string; closedSales: number; forecast: number }[];
  currency: string;
}) {
  const hasData = data.some((point) => point.closedSales || point.forecast);
  if (!hasData) return <ChartEmpty message="No sales data yet." />;
  const money = (value: unknown) => formatMoneyShort(Number(value), currency) ?? "";
  return (
    <ChartContainer
      config={revenueConfig}
      className="aspect-auto h-60 w-full sm:h-72"
      aria-label="Won sales and probability-weighted forecast chart"
    >
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {(["closedSales", "forecast"] as const).map((key) => (
            <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.2} />
              <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} minTickGap={16} tickMargin={8} />
        <YAxis tickFormatter={money} tickLine={false} axisLine={false} width={56} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="dot"
              formatter={(value, name) => (
                <div className="flex flex-1 items-center justify-between gap-3 leading-none">
                  <span className="text-muted-foreground">
                    {revenueConfig[name as keyof typeof revenueConfig]?.label ?? name}
                  </span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {money(value)}
                  </span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Area
          type="monotone"
          dataKey="closedSales"
          stroke="var(--color-closedSales)"
          fill="url(#fill-closedSales)"
          strokeWidth={2}
        />
        <Area
          type="monotone"
          dataKey="forecast"
          stroke="var(--color-forecast)"
          fill="url(#fill-forecast)"
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function PipelineStageChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((sum, entry) => sum + entry.value, 0);
  if (!total) return <ChartEmpty message="No opportunities yet." />;
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-4 @min-[28rem]:flex-row @min-[28rem]:gap-5">
      <div aria-hidden="true" className="relative size-40 shrink-0">
        <ChartContainer config={stageConfig} className="aspect-square size-full">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={54}
              outerRadius={72}
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={chartRamp[index % chartRamp.length]} />
              ))}
            </Pie>
            <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-3xl font-semibold tabular-nums tracking-tight">{total}</p>
            <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">
              {total === 1 ? "Opportunity" : "Opportunities"}
            </p>
          </div>
        </div>
      </div>
      <div className="w-full min-w-0 @min-[28rem]:flex-1">
        <div
          aria-hidden="true"
          className="flex items-center gap-3 border-b border-border/60 pb-2 text-[11px] text-muted-foreground"
        >
          <span className="flex-1">Stage</span>
          <span className="w-8 text-right">Count</span>
          <span className="w-10 text-right">Share</span>
        </div>
        <ul aria-label="Opportunities by stage" className="divide-y divide-border/40">
          {data.map((entry, index) => {
            const share = total > 0 ? Math.round((entry.value / total) * 100) : 0;
            return (
              <li key={entry.name} className="flex items-center gap-3 py-2.5">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: chartRamp[index % chartRamp.length] }}
                />
                <span className="min-w-0 flex-1 text-xs leading-5 break-words text-foreground sm:text-sm">
                  {entry.name}
                </span>
                <span className="w-8 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
                  {entry.value}
                </span>
                <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {share}%
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="grid min-h-28 place-items-center rounded-lg border border-dashed border-border/60 bg-muted/20 px-6 text-center text-sm leading-6 text-muted-foreground">
      {message}
    </div>
  );
}
