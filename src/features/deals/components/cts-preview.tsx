"use client";

import { Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { ownLevelFormats } from "../lib/list-numbers";

const FRAME_ID = "cts-preview";

/**
 * Print styles inside the frame: pages edge to edge at the Word file's own page size (its margins
 * are the pages' padding), with the grey backdrop and shadows dropped.
 */
const printCss = (width: string, height: string, compact: boolean) => `
  body { margin: 0; }${
    compact
      ? `
  /* An AR prints on one legal (long) sheet: the page that size, with narrower margins. */
  .docx-wrapper > section.docx { width: ${width} !important; min-height: ${height} !important; padding: 0.45in 0.6in !important; }`
      : ""
  }
  /* Word underlines straight through a comma's tail; the browser broke the line around it. */
  section.docx * { text-decoration-skip-ink: none; }
  /* A paragraph's own size is the browser's 16px, not its text's: as each line's minimum it made
     some lines taller than others. Its text keeps its own size; blank spacer lines keep theirs. */
  section.docx p:has(span:not(:empty)) { font-size: 0; }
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
function fitPages(doc: Document, smallest = 85) {
  for (const page of doc.querySelectorAll<HTMLElement>("section.docx")) {
    const body = page.querySelector<HTMLElement>(":scope > article");
    if (!body) continue;
    const style = getComputedStyle(page);
    const height = parseFloat(style.minHeight);
    const width = page.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    for (let scale = 99; page.offsetHeight > height + 0.5 && scale >= smallest; scale--) {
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
 * The filled-in contract (or AR, or LOI) as Word lays it out, page by page. It renders in a frame so printing
 * shows only the contract, never the app around it. Every time the page is shown it is made
 * again from the latest details, even when the app kept the page from an earlier visit.
 */
const copy = {
  cts: {
    title: "Contract to Sell preview",
    loading: "Filling in the contract…",
    failed: "Couldn't make the CTS. Try again.",
  },
  ar: {
    title: "Acknowledgement receipt preview",
    loading: "Filling in the AR…",
    failed: "Couldn't make the AR. Try again.",
  },
  loi: {
    title: "Letter of intent preview",
    loading: "Filling in the LOI…",
    failed: "Couldn't make the LOI. Try again.",
  },
};

export function CtsPreview({ src, kind = "cts" }: { src: string; kind?: keyof typeof copy }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [problem, setProblem] = useState(copy[kind].failed);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let live = true;
    void (async () => {
      try {
        // A new address each time, so nothing between here and the server hands back an old file.
        const response = await fetch(
          `${src}${src.includes("?") ? "&" : "?"}preview&at=${Date.now()}`,
          {
            cache: "no-store",
          },
        );
        if (!response.ok) {
          // The server says why: the template's fields, or the opportunity's details.
          const reason = (await response.text()).trim();
          if (live && reason && response.status !== 404) setProblem(reason);
          throw new Error(reason);
        }
        const [{ renderAsync }, file] = await Promise.all([
          import("docx-preview"),
          response.blob(),
        ]);
        const doc = frame.contentDocument;
        if (!live || !doc?.body) return;
        // Clear the last contract before drawing the new one.
        doc.head.replaceChildren();
        doc.body.replaceChildren();
        doc.documentElement.style.zoom = "";
        await renderAsync(file, doc.body, doc.head, {
          ignoreLastRenderedPageBreak: true,
          hideWrapperOnPrint: true,
        });
        if (!live) return;
        for (const sheet of doc.querySelectorAll("style"))
          sheet.textContent = ownLevelFormats(sheet.textContent ?? "");
        const page = doc.querySelector<HTMLElement>("section.docx");
        const style = doc.createElement("style");
        // An AR fits one legal sheet (8.5 × 13 in, the long bond paper), shrinking its text if need be.
        const compact = kind === "ar";
        style.textContent = compact
          ? printCss("8.5in", "13in", true)
          : printCss(page?.style.width || "8.5in", page?.style.minHeight || "11in", false);
        doc.head.append(style);
        // After the styles, which change line heights: fit what they leave too long.
        fitPages(doc, compact ? 70 : 85);
        // Shrink the pages to fit a phone; printing resets it.
        const fit = Math.min(1, frame.clientWidth / ((page?.offsetWidth ?? 816) + 32));
        doc.documentElement.style.zoom = String(fit);
        frame.style.height = `${Math.ceil(doc.documentElement.scrollHeight * fit)}px`;
        setStatus("ready");
      } catch {
        if (live) setStatus("failed");
      }
    })();
    return () => {
      live = false;
    };
  }, [src, kind]);

  return (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-muted/40">
      {status !== "ready" && (
        <p className="p-6 text-center text-[13px] text-muted-foreground" role="status">
          {status === "loading" ? copy[kind].loading : problem}
        </p>
      )}
      <iframe
        ref={frameRef}
        id={FRAME_ID}
        title={copy[kind].title}
        className={cn("block w-full border-0", status !== "ready" && "h-0")}
      />
    </div>
  );
}
