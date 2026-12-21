"use client";

import { FileSignature, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify, notifyLoading } from "@/components/ui/toast";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import { uploadSignedCts } from "../actions/signed-cts.actions";

/** A bill line's signed CTS: view it, and upload it (the last one moves Reservation to Won). */
export function SignedCtsUpload({
  dealId,
  billItemId,
  documentId,
  canUpload,
}: {
  dealId: string;
  billItemId: string;
  documentId: string | null;
  canUpload: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex items-center gap-2">
      {documentId && (
        <a
          href={`/api/documents/${documentId}/download?inline=1`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <FileSignature aria-hidden="true" className="size-3.5" />
          View
        </a>
      )}
      {canUpload && (
        <>
          <input
            ref={input}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="sr-only"
            aria-label="Signed CTS file"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              start(async () => {
                const toastId = notifyLoading("Uploading signed CTS…", "signed-cts");
                const fileError = await documentFileError(file, requirementFileTypes);
                if (fileError) {
                  notify("Signed CTS not accepted", "error", {
                    id: toastId,
                    description: fileError,
                  });
                  return;
                }
                try {
                  const result = await uploadSignedCts(dealId, billItemId, file);
                  if (!result.success) {
                    notify("Signed CTS not uploaded", "error", {
                      id: toastId,
                      description: result.error.message,
                    });
                    return;
                  }
                  notify(result.data.message, "success", toastId);
                  router.refresh();
                } catch {
                  notify("Couldn't confirm the upload", "error", {
                    id: toastId,
                    description: "Refresh the bill to check before uploading again.",
                  });
                }
              });
            }}
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            <Upload aria-hidden="true" className="size-3.5" />
            {documentId ? "Replace" : "Upload"}
          </Button>
        </>
      )}
    </div>
  );
}
