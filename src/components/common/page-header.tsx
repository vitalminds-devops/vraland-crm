"use client";

import { useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BackSlotContext, HeaderSlotContext } from "./header-slot";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  const slot = useContext(HeaderSlotContext);
  const [backSlot, setBackSlot] = useState<HTMLDivElement | null>(null);

  const titleBlock = (
    <div className="flex min-w-0 items-center gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-lg sm:text-xl font-semibold leading-tight tracking-[-0.02em] text-foreground">
          {title}
        </h1>
        {description ? (
          <p className="mt-0.5 hidden truncate text-[12.5px] leading-snug text-muted-foreground sm:block">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );

  const actionsRow = actions ? (
    // Back sits at the left end, apart from the actions on the right: going somewhere is not
    // doing something. Phones collapse the row when everything in it moved to the top bar or
    // floats (data-phone-hidden). Buttons have no use on paper.
    <BackSlotContext.Provider value={backSlot}>
      <div className="flex flex-wrap items-center gap-2 pb-6 max-sm:[&:not(:has(>div>:not([data-phone-hidden])))]:pb-0 print:hidden">
        <div
          ref={setBackSlot}
          data-phone-hidden=""
          className="mr-auto flex empty:hidden max-sm:hidden"
        />
        <div className="flex flex-wrap items-center justify-start gap-2 sm:ml-auto sm:justify-end">
          {actions}
        </div>
      </div>
    </BackSlotContext.Provider>
  ) : null;

  // Used outside the shell: render inline
  if (slot === undefined) {
    return (
      <header className="flex flex-wrap items-center justify-between gap-4 pb-6">
        {titleBlock}
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
    );
  }

  return (
    <>
      {slot ? createPortal(titleBlock, slot) : null}
      {actionsRow}
    </>
  );
}
