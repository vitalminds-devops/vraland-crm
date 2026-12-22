"use client";

import { createContext } from "react";

export const HeaderSlotContext = createContext<HTMLElement | null | undefined>(undefined);

/** The left end of a page's actions row, where its Back button goes, apart from the actions. */
export const BackSlotContext = createContext<HTMLElement | null>(null);
