"use client";

import { useState } from "react";
import { ToolbarSearch } from "@/components/ui/toolbar-helpers";

type Person = { id: string; firstName: string; lastName: string | null; email: string };

/** Show this many matches; typing more narrows them. */
const SHOWN = 8;

/**
 * Choose one person by typing part of their name or email: a search box with the best matches
 * under it. Those who already have access are marked.
 */
export function PersonSearchPicker({
  people,
  marked,
  onPick,
}: {
  people: readonly Person[];
  /** People to mark "has access". */
  marked: ReadonlySet<string>;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = people.filter((person) =>
    `${person.firstName} ${person.lastName ?? ""} ${person.email}`.toLowerCase().includes(term),
  );
  return (
    <div className="grid w-full gap-2 sm:w-96">
      <ToolbarSearch
        value={query}
        onValueChange={setQuery}
        placeholder="Search people by name or email"
        aria-label="Person"
        autoFocus
      />
      {matches.length ? (
        <ul className="divide-y divide-border/40 rounded-lg border border-border/60">
          {matches.slice(0, SHOWN).map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => onPick(person.id)}
                className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-muted/40 focus-visible:bg-muted/50 focus-visible:outline-none"
              >
                <span className="min-w-0 truncate">
                  <span className="font-medium">
                    {person.firstName} {person.lastName}
                  </span>{" "}
                  <span className="text-muted-foreground">{person.email}</span>
                </span>
                {marked.has(person.id) && (
                  <span className="shrink-0 text-[12px] text-muted-foreground">has access</span>
                )}
              </button>
            </li>
          ))}
          {matches.length > SHOWN && (
            <li className="px-3 py-2 text-[12px] text-muted-foreground">
              {matches.length - SHOWN} more: type to narrow.
            </li>
          )}
        </ul>
      ) : (
        <p className="px-1 text-[13px] text-muted-foreground">No one matches.</p>
      )}
    </div>
  );
}
