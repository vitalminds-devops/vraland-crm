"use client";

import { Archive, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toast";
import { archiveDevelopment, restoreDevelopment } from "../actions/development-archive.actions";

export function DevelopmentArchiveButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      className="gap-2"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Archive ${name}?`)) return;
        startTransition(async () => {
          const result = await archiveDevelopment(id);
          if (!result.success) {
            notify(result.error.message, "error");
            return;
          }
          notify("Archived.", "success");
          router.replace("/developments");
        });
      }}
    >
      <Archive aria-hidden="true" className="size-4" />
      {pending ? "Archiving…" : "Archive"}
    </Button>
  );
}

export function DevelopmentRestoreButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      className="gap-2"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await restoreDevelopment(id);
          if (!result.success) {
            notify(result.error.message, "error");
            return;
          }
          notify("Restored.", "success");
          router.refresh();
        })
      }
    >
      <RotateCcw aria-hidden="true" className="size-4" />
      {pending ? "Restoring…" : "Restore"}
    </Button>
  );
}
