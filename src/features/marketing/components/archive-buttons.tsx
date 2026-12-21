"use client";

import { Archive, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toast";
import {
  archiveMarketingRecord,
  restoreMarketingRecord,
  type MarketingArchiveKind,
} from "../actions/marketing-archive.actions";

/** Archive on a live campaign, follow-up or template; Restore once it is archived. */
export function MarketingArchiveButton({
  kind,
  id,
  name,
  archived,
}: {
  kind: MarketingArchiveKind;
  id: string;
  name: string;
  archived: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      className="gap-2"
      disabled={pending}
      onClick={() => {
        if (!archived && !window.confirm(`Archive "${name}"?`)) return;
        startTransition(async () => {
          const result = archived
            ? await restoreMarketingRecord(kind, id)
            : await archiveMarketingRecord(kind, id);
          if (!result.success) {
            notify(result.error.message, "error");
            return;
          }
          notify(archived ? "Restored." : "Archived.", "success");
          router.refresh();
        });
      }}
    >
      {archived ? (
        <RotateCcw aria-hidden="true" className="size-4" />
      ) : (
        <Archive aria-hidden="true" className="size-4" />
      )}
      {archived ? "Restore" : "Archive"}
    </Button>
  );
}
