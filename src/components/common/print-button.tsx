"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { printInLightTheme } from "@/lib/utils/print";

/** Opens the browser's print window, which can also save the page as a PDF. */
export function PrintButton({ label = "Print / Save as PDF" }: { label?: string }) {
  return (
    <Button type="button" variant="secondary" className="gap-2" onClick={printInLightTheme}>
      <Printer aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
