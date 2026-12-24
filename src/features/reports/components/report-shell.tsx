import { Download, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { LinkTabs } from "@/components/common/link-tabs";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { PrintButton } from "@/components/common/print-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ReportFilters } from "../schemas/report-filter.schema";
import styles from "./report-print.module.css";

type Options = Awaited<ReturnType<typeof import("../queries/report.queries").getReportOptions>>;
const tabs = [
  { href: "/reports/charts", label: "Charts" },
  { href: "/reports/sales", label: "Sales" },
  { href: "/reports/forecast", label: "Forecast" },
  { href: "/reports/agents", label: "Leaderboard" },
  { href: "/reports/commissions", label: "Commissions" },
];

/** The filters every report understands, in a stable order. */
const filterKeys = ["agent", "development", "propertyType"] as const;

/**
 * Every report's frame: one Reports header, the report tabs, then one row of filters. Dates and
 * Agent are always there; Development and Property type wait under More filters, and only on the
 * reports that use them. `toolbar` holds a report's own switch, on the right of the row.
 */
export function ReportShell({
  title,
  description,
  active,
  filters,
  options,
  children,
  toolbar,
  extendedFilters = false,
  exportable = true,
}: {
  title: string;
  description: string;
  active: string;
  filters: ReportFilters;
  options: Options;
  children: ReactNode;
  toolbar?: ReactNode;
  extendedFilters?: boolean;
  /** False on a page with nothing to export, such as Charts. */
  exportable?: boolean;
}) {
  const query = new URLSearchParams({ from: filters.from, to: filters.to });
  for (const key of filterKeys) {
    if (key !== "agent" && !extendedFilters) continue;
    const value = filters[key];
    if (value) query.set(key, value);
  }
  if (filters.sold) query.set("sold", filters.sold);
  const withFilters = (href: string) => `${href}?${query.toString()}`;
  const more = extendedFilters ? [filters.development, filters.propertyType].filter(Boolean) : [];
  const filtered = Boolean(filters.agent) || more.length > 0;

  return (
    <PageContainer className={styles.report}>
      <PageHeader
        title="Reports"
        description={description}
        actions={
          <>
            {exportable && (
              <a
                href={`/api/reports/${active.split("/").pop()}/export?${query.toString()}`}
                className={buttonVariants({ variant: "secondary" })}
              >
                <Download aria-hidden="true" className="mr-2 h-4 w-4" />
                Export
              </a>
            )}
            <PrintButton />
          </>
        }
      />
      {/* On paper the app's top bar is gone, so the report names itself. */}
      <header className="hidden print:block">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {filters.from} to {filters.to}
        </p>
      </header>
      <div className="mt-2 print:hidden">
        <LinkTabs
          label="Reports"
          tabs={tabs.map((tab) => ({
            href: withFilters(tab.href),
            label: tab.label,
            active: tab.href === active,
          }))}
        />
      </div>

      <form
        method="get"
        aria-label="Report filters"
        className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-border/60 bg-card p-3 sm:p-4 print:hidden"
      >
        <Field label="From">
          <DatePicker name="from" defaultValue={filters.from} className={`${control} w-40`} />
        </Field>
        <Field label="To">
          <DatePicker name="to" defaultValue={filters.to} className={`${control} w-40`} />
        </Field>
        <Field label="Agent">
          <NativeSelect
            name="agent"
            defaultValue={filters.agent ?? ""}
            className={`${control} w-48 pr-9`}
          >
            <NativeSelectOption value="">Everyone</NativeSelectOption>
            {options.agents.map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {option.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {extendedFilters && (
          <details className="group relative" open={more.length > 0 || undefined}>
            <summary
              className={buttonVariants({
                variant: "secondary",
                className: "h-10 cursor-pointer list-none gap-2 [&::-webkit-details-marker]:hidden",
              })}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              {`More filters${more.length ? ` (${more.length})` : ""}`}
            </summary>
            <div className="mt-3 flex flex-wrap gap-3">
              <Field label="Development">
                <NativeSelect
                  name="development"
                  defaultValue={filters.development ?? ""}
                  className={`${control} w-48 pr-9`}
                >
                  <NativeSelectOption value="">All</NativeSelectOption>
                  {options.developments.map((option) => (
                    <NativeSelectOption key={option.id} value={option.id}>
                      {option.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Property type">
                <NativeSelect
                  name="propertyType"
                  defaultValue={filters.propertyType ?? ""}
                  className={`${control} w-44 pr-9`}
                >
                  <NativeSelectOption value="">All</NativeSelectOption>
                  {options.propertyTypes.map((option) => (
                    <NativeSelectOption key={option} value={option}>
                      {label(option)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          </details>
        )}
        {filters.sold && <input type="hidden" name="sold" value={filters.sold} />}
        <div className="flex items-center gap-3">
          <Button type="submit" variant="primary" className="h-10">
            Apply
          </Button>
          {filtered && (
            <Link
              href={`${active}?${new URLSearchParams({ from: filters.from, to: filters.to })}`}
              className="text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Clear filters
            </Link>
          )}
        </div>
        {toolbar && <div className="ml-auto self-center">{toolbar}</div>}
      </form>
      <div className="mt-5">{children}</div>
    </PageContainer>
  );
}

function Field({ label: title, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1 text-[12.5px] text-muted-foreground">
      <span>{title}</span>
      {children}
    </label>
  );
}
const control =
  "h-10 min-w-0 max-w-full rounded-md border border-border/60 bg-background px-3 text-sm text-foreground outline-none transition-all hover:border-border focus-visible:ring-2 focus-visible:ring-primary/25";
const label = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());

export function ReportEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border/60 p-12 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
