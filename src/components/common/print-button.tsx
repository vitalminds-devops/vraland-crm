"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print window, which can also save the page as a PDF. */
export function PrintButton({ label = "Print / Save as PDF" }: { label?: string }) {
  return (
    <Button
      type="button"
      variant="secondary"
      className="gap-2"
      onClick={() => {
        // Paper is white: print in the light theme, then give the reader theirs back.
        const root = document.documentElement;
        const dark = root.classList.contains("dark");
        root.classList.remove("dark");
        window.print();
        if (dark) root.classList.add("dark");
      }}
    >
      <Printer aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}
