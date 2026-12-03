"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

const FRAME_ID = "cts-preview";

/**
 * Print styles inside the frame: pages edge to edge at the Word file's own page size (its margins
 * are the pages' padding), with the grey backdrop and shadows dropped.
 */
const printCss = (width: string, height: string) => `
  body { margin: 0; }
  @page { size: ${width} ${height}; margin: 0; }
  @media print {
    html { zoom: 1 !important; }
    .docx-wrapper { background: none !important; padding: 0 !important; display: block !important; }
    .docx-wrapper > section.docx { box-shadow: none !important; margin: 0 !important; min-height: 0 !important; break-after: page; }
    .docx-wrapper > section.docx:last-of-type { break-after: auto; }
  }`;

/**
 * The browser sets text a little wider than Word, so a full page can run a few lines over and
 * print onto an extra sheet. Shrink just those pages' text until each fits, keeping line width.
 */
function fitPages(doc: Document) {
  for (const page of doc.querySelectorAll<HTMLElement>("section.docx")) {
    const body = page.querySelector<HTMLElement>(":scope > article");
    if (!body) continue;
    const style = getComputedStyle(page);
    const height = parseFloat(style.minHeight);
    const width = page.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    for (let scale = 99; page.offsetHeight > height + 0.5 && scale >= 85; scale--) {
      body.style.zoom = String(scale / 100);
      body.style.width = `${(width * 100) / scale}px`;
    }
  }
}

/** Prints the CTS preview, which the browser can also save as a PDF. */
export function PrintCtsButton() {
  return (
    <Button
      type="button"
      className="gap-2"
      onClick={() =>
        (document.getElementById(FRAME_ID) as HTMLIFrameElement | null)?.contentWindow?.print()
      }
    >
      <Printer aria-hidden="true" className="size-4" />
      Print / Save as PDF
    </Button>
  );
}

/**
 * The filled-in contract as Word lays it out, page by page. It renders in a frame so printing
 * shows only the contract, never the app around it.
 */
export function CtsPreview({ src }: { src: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  const render = async (frame: HTMLIFrameElement) => {
    const doc = frame.contentDocument;
    if (!doc?.body || doc.body.dataset.rendered) return;
    doc.body.dataset.rendered = "1";
    try {
      const response = await fetch(src, { cache: "no-store" });
      if (!response.ok) throw new Error(await response.text());
      const { renderAsync } = await import("docx-preview");
      await renderAsync(await response.blob(), doc.body, doc.head, {
        ignoreLastRenderedPageBreak: true,
        hideWrapperOnPrint: true,
      });
      fitPages(doc);
      const page = doc.querySelector<HTMLElement>("section.docx");
      const style = doc.createElement("style");
      style.textContent = printCss(page?.style.width || "8.5in", page?.style.minHeight || "11in");
      doc.head.append(style);
      // Shrink the pages to fit a phone; printing resets it.
      const fit = Math.min(1, frame.clientWidth / ((page?.offsetWidth ?? 816) + 32));
      doc.documentElement.style.zoom = String(fit);
      frame.style.height = `${Math.ceil(doc.documentElement.scrollHeight * fit)}px`;
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-muted/40">
      {status !== "ready" && (
        <p className="p-6 text-center text-[13px] text-muted-foreground" role="status">
          {status === "loading"
            ? "Filling in the contract…"
            : "Couldn't make the CTS. Check the template's fields."}
        </p>
      )}
      <iframe
        id={FRAME_ID}
        title="Contract to Sell preview"
        // The empty frame's document is ready at once; filling it from the ref avoids a load
        // event that can fire before hydration.
        ref={(frame) => {
          if (frame) void render(frame);
        }}
        className={cn("block w-full border-0", status !== "ready" && "h-0")}
      />
    </div>
  );
}
