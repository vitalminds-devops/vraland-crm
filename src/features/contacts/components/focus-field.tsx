"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/**
 * On the edit form, `?focus=birthDate` scrolls to that field and puts the cursor in it, so a
 * "+ Date of birth" chip lands right on it. Unknown names do nothing.
 */
export function FocusField() {
  const name = useSearchParams().get("focus");
  useEffect(() => {
    if (!name || !/^[A-Za-z0-9]+$/.test(name)) return;
    // Fields render after the form mounts; one frame later they are there.
    const frame = requestAnimationFrame(() => {
      const field = document.querySelector<HTMLElement>(
        `[name="${name}"], [name^="${name}"], #${name}`,
      );
      if (!field) return;
      field.scrollIntoView({ block: "center" });
      field.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [name]);
  return null;
}
