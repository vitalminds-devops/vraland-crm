"use client";

import { Download, FileCog, FileText, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ListRow, RowList } from "@/components/common/list-row";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { notify } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/types/action-result";

/** One Word template: what it is for, its file, and the server actions that replace or remove it. */
export type TemplateRowData = {
  key: string;
  title: string;
  fileName: string | null;
  downloadHref: string;
  upload: (form: FormData) => Promise<ActionResult>;
  remove: () => Promise<ActionResult>;
  /** Sent with the file, such as the development it belongs to. */
  formFields?: Record<string, string>;
};

/** The fields one kind of template can use, with short notes. */
export type TemplateFieldGroup = {
  title: string;
  fields: readonly (readonly [name: string, label: string])[];
  notes?: readonly string[];
};

/** A Templates button that opens the Word templates the CRM fills in, with their fields. */
export function TemplatesButton({
  rows,
  fieldGroups,
}: {
  rows: readonly TemplateRowData[];
  fieldGroups: readonly TemplateFieldGroup[];
}) {
  const [open, setOpen] = useState(false);
  const added = rows.filter((row) => row.fileName).length;
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1.5"
        onClick={() => setOpen(true)}
      >
        <FileCog aria-hidden="true" className="size-3.5" />
        Templates
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Templates"
        description={`${added} of ${rows.length} uploaded`}
        className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto"
      >
        <div className="mt-4">
          <RowList>
            {rows.map((row) => (
              <TemplateRow key={row.key} row={row} />
            ))}
          </RowList>
        </div>
        {fieldGroups.map((group) => (
          <details key={group.title} className="mt-3 text-[12.5px]">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
              {group.title}
            </summary>
            <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)]">
              {group.fields.map(([name, label]) => (
                <div key={name} className="contents">
                  <dt className="font-mono text-[12px]">{`{${name}}`}</dt>
                  <dd className="text-muted-foreground max-sm:mb-1.5">{label}</dd>
                </div>
              ))}
            </dl>
            {group.notes?.map((note) => (
              <p key={note} className="mt-1.5 text-muted-foreground">
                {note}
              </p>
            ))}
          </details>
        ))}
      </Modal>
    </>
  );
}

/** One template: upload, download to edit, replace or remove. */
function TemplateRow({ row }: { row: TemplateRowData }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>, done: string) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          notify(result.error.message || "Try again.", "error");
          return;
        }
        notify(done, "success");
        router.refresh();
      } catch {
        notify("Couldn't save the template. Try again.", "error");
      }
    });

  const upload = (file: File | undefined) => {
    if (!file) return;
    const form = new FormData();
    for (const [name, value] of Object.entries(row.formFields ?? {})) form.set(name, value);
    form.set("file", file);
    run(() => row.upload(form), "Template saved.");
  };

  return (
    <ListRow
      title={row.title}
      meta={[
        row.fileName ? (
          <span className="flex min-w-0 items-center gap-1.5 break-words">
            <FileText aria-hidden="true" className="size-3.5 shrink-0" />
            {row.fileName}
          </span>
        ) : (
          "No template yet"
        ),
      ]}
      actions={
        // One line, so download and remove never stack above Replace.
        <div className="flex items-center gap-1">
          {row.fileName && (
            <>
              <a
                href={row.downloadHref}
                aria-label={`Download ${row.title} template`}
                title="Download template"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Download aria-hidden="true" className="size-4" />
              </a>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Remove ${row.title} template`}
                title="Remove template"
                disabled={pending}
                onClick={() => run(row.remove, "Template removed.")}
                className="size-8 p-0 text-muted-foreground"
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => input.current?.click()}
            className="gap-1.5"
          >
            <Upload aria-hidden="true" className="size-3.5" />
            {row.fileName ? "Replace" : "Upload"}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(event) => {
              upload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      }
    />
  );
}
