"use client";

import { FileSignature, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { notify, notifyLoading } from "@/components/ui/toast";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import { uploadRequirementDocument } from "@/features/contacts/actions/requirement.actions";
import { uploadSignedCts } from "../actions/signed-cts.actions";

/**
 * A bill line's signed CTS: view it, and upload it (the last one moves Reservation to Won). With
 * `requirementId` it uploads that required document of the contact instead.
 */
export function SignedCtsUpload({
  dealId,
  billItemId,
  documentId,
  canUpload,
  requirementId,
}: {
  dealId: string;
  billItemId: string;
  requirementId?: string;
  documentId: string | null;
  canUpload: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const name = requirementId ? "Document" : "Signed CTS";
  const upload = async (file: File) => {
    if (!requirementId) return uploadSignedCts(dealId, billItemId, file);
    const form = new FormData();
    form.set("id", requirementId);
    form.set("file", file);
    const result = await uploadRequirementDocument(form);
    return result.success ? { ...result, data: { message: "Uploaded." } } : result;
  };

  return (
    // Fixed slots, so View and Upload/Replace line up down a list whether a file is there or not.
    <div className="flex shrink-0 items-center justify-end gap-2">
      {documentId ? (
        <a
          href={`/api/documents/${documentId}/download?inline=1`}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({
            variant: "secondary",
            size: "sm",
            className: "h-8 w-20 gap-1.5 px-2.5 text-[12.5px]",
          })}
        >
          <FileSignature aria-hidden="true" className="size-3.5" />
          View
        </a>
      ) : (
        <span aria-hidden="true" className="w-20" />
      )}
      {canUpload && (
        <>
          <input
            ref={input}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="sr-only"
            aria-label={`${name} file`}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              start(async () => {
                const toastId = notifyLoading(`Uploading ${name.toLowerCase()}…`, billItemId);
                const fileError = await documentFileError(file, requirementFileTypes);
                if (fileError) {
                  notify(`${name} not accepted`, "error", {
                    id: toastId,
                    description: fileError,
                  });
                  return;
                }
                try {
                  const result = await upload(file);
                  if (!result.success) {
                    notify(`${name} not uploaded`, "error", {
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
            className="h-8 w-24 gap-1.5 px-2.5 text-[12.5px]"
          >
            <Upload aria-hidden="true" className="size-3.5" />
            {documentId ? "Replace" : "Upload"}
          </Button>
        </>
      )}
    </div>
  );
}
