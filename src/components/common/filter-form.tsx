"use client";

import Form from "next/form";
import { usePathname } from "next/navigation";
import { useRef, type ComponentProps } from "react";

/** How long typing must pause before a search applies. */
const SEARCH_DELAY_MS = 350;

/**
 * GET filter bar that applies as soon as a dropdown changes, and a search box once typing pauses
 * (Enter applies it at once). Replaces the per-page "Filter" / "Apply filters" buttons.
 */
export function FilterForm(props: Omit<ComponentProps<"form">, "action">) {
  const pathname = usePathname();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  return (
    <Form
      {...props}
      action={pathname}
      replace
      scroll={false}
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
      }}
      onInput={(event) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || input.name !== "search") return;
        const form = event.currentTarget;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => form.requestSubmit(), SEARCH_DELAY_MS);
      }}
      onSubmit={(event) => {
        clearTimeout(timer.current);
        props.onSubmit?.(event);
      }}
    />
  );
}
