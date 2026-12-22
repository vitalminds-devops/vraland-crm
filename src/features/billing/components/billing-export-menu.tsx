"use client";

import { ChevronDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { billLineKindLabels, billLineKinds } from "../lib/bill-line-kinds";

/** Export: every bill, or only units, House improvement or parking, one row per line. */
export function BillingExportMenu({ query }: { query: Record<string, string> }) {
  const href = (extra: Record<string, string> = {}) =>
    `/api/billing/export?${new URLSearchParams({ ...query, ...extra })}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="secondary" className="gap-2">
          <Download aria-hidden="true" className="size-4" />
          Export
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem asChild>
          <a href={href()}>All bills</a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={href({ view: "downpayment" })}>Downpayments (DP 1, DP 2 …)</a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {billLineKinds.map((kind) => (
          <DropdownMenuItem key={kind} asChild>
            <a href={href({ kind })}>{billLineKindLabels[kind]} only</a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
