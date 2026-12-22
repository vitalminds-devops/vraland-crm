"use client";

import { useId, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { EmptyCardState } from "./empty-card-state";
import { FieldValue, type InfoFieldSpec } from "./info-field";

/** A named group of fields rendered under a small subheading. */
export type InfoFieldGroup = {
  heading?: string;
  fields: InfoFieldSpec[];
};

type InfoCardProps = {
  title: string;
  /** One or more groups; a bare `fields` array is treated as a single group. */
  groups?: InfoFieldGroup[];
  fields?: InfoFieldSpec[];
  /** Destination for the muted "Add" links and the empty-state button. */
  editHref?: string;
  /** Message shown when every field in the card is empty. */
  emptyMessage?: string;
  /** Optional extra content rendered inside the card (e.g. notes form). */
  children?: ReactNode;
  className?: string;
};

function hasValue(value: InfoFieldSpec["value"]): boolean {
  if (value === null || value === undefined) return false;
  return typeof value === "string" ? value.trim().length > 0 : true;
}

export function InfoCard({
  title,
  groups,
  fields,
  editHref,
  emptyMessage = "No details have been added yet.",
  children,
  className,
}: InfoCardProps) {
  const headingId = useId();

  const resolvedGroups: InfoFieldGroup[] = groups ?? [{ fields: fields ?? [] }];
  const allFields = resolvedGroups.flatMap((group) => group.fields);
  const cardIsEmpty = allFields.every((field) => !hasValue(field.value));

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        // The shared panel look: slim header, 16px body, no shadow.
        "rounded-xl border border-border/60 bg-card",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
        <h2 id={headingId} className="text-[14px] font-semibold leading-none">
          {title}
        </h2>
        {/* One Edit for the whole card; what is missing is listed as chips. */}
        {editHref && (
          <ButtonLink href={editHref} variant="secondary" size="sm" className="gap-1.5">
            <Pencil aria-hidden="true" className="size-3.5" />
            Edit
          </ButtonLink>
        )}
      </div>

      {cardIsEmpty ? (
        <div className="p-4">
          <EmptyCardState message={emptyMessage} actionHref={editHref} />
        </div>
      ) : (
        <div className="divide-y divide-border/40">
          {resolvedGroups.map((group, index) => {
            const filled = group.fields.filter((spec) => hasValue(spec.value));
            const missing = group.fields.filter((spec) => !hasValue(spec.value));
            return (
              <div key={group.heading ?? index} className="space-y-2 p-4">
                {group.heading && (
                  <h3 className="text-[12px] text-muted-foreground">{group.heading}</h3>
                )}
                {/* What is known: a fixed label column, two to a row on wide screens. */}
                {filled.length > 0 && (
                  <dl className="grid gap-x-8 text-[13px] md:grid-cols-2">
                    {filled.map((spec) => (
                      <div
                        key={spec.label}
                        className={cn(
                          "grid grid-cols-[8rem_minmax(0,1fr)] items-baseline gap-3 border-b border-border/40 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)]",
                          spec.wide && "md:col-span-2",
                        )}
                      >
                        <dt className="text-muted-foreground">{spec.label}</dt>
                        <dd className="min-w-0">
                          <FieldValue field={spec} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {/* What is missing: one chip each, opening the form. */}
                {missing.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[13px]">
                    <span
                      className={
                        filled.length
                          ? "text-muted-foreground"
                          : "text-amber-700 dark:text-amber-400"
                      }
                    >
                      {filled.length ? "Missing:" : "None yet"}
                    </span>
                    {missing.map((spec) =>
                      editHref ? (
                        <Link
                          key={spec.label}
                          href={spec.name ? `${editHref}?focus=${spec.name}` : editHref}
                          className="inline-flex h-7 items-center rounded-full border border-border px-3 text-[12.5px] font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          + {spec.label}
                        </Link>
                      ) : (
                        <span
                          key={spec.label}
                          className="inline-flex h-7 items-center rounded-full border border-dashed border-border px-3 text-[12.5px] text-muted-foreground"
                        >
                          {spec.label}
                        </span>
                      ),
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {children}
        </div>
      )}
    </section>
  );
}
