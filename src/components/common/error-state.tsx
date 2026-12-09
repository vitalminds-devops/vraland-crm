"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { VraMark } from "./vra-mark";

/** What an error boundary shows: the VRA mark, what failed, and Try again. */
export function ErrorState({
  title,
  description = "Something went wrong. Try again.",
  retry,
  className,
}: {
  title: string;
  description?: string;
  retry: () => void;
  className?: string;
}) {
  return (
    <div className={cn("grid min-h-96 place-items-center px-4 py-12 text-center", className)}>
      <div className="flex max-w-sm flex-col items-center">
        <VraMark className="size-14" />
        <h2 className="mt-5 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-foreground">
          {title}
        </h2>
        <p className="mt-2 text-[14px] leading-6 text-muted-foreground">{description}</p>
        <Button className="mt-6 gap-1.5" onClick={retry}>
          <RotateCw aria-hidden="true" className="size-4" /> Try again
        </Button>
      </div>
    </div>
  );
}
