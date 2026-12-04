"use client";

import { Download, FileText, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { notify } from "@/components/ui/toast";
import { removeCtsTemplate, saveCtsTemplate } from "../actions/development-cts.actions";

/** The development's Contract to Sell template: upload, download to edit, replace or remove. */
export function CtsTemplatePanel({
  developmentId,
  fileName,
  fields,
}: {
  developmentId: string;
  fileName: string | null;
  fields: readonly (readonly [name: string, label: string])[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const run = (
    action: () => Promise<{ success: boolean; error?: { message: string } }>,
    done: string,
  ) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          notify(result.error?.message ?? "Try again.", "error");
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
    form.set("developmentId", developmentId);
    form.set("file", file);
    run(() => saveCtsTemplate(form), "Template saved.");
  };

  return (
    <Panel
      title="CTS template"
      actions={
        <>
          {fileName && (
            <>
              <a
                href={`/api/developments/${developmentId}/cts`}
                aria-label="Download template"
                title="Download template"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Download aria-hidden="true" className="size-4" />
              </a>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove template"
                title="Remove template"
                disabled={pending}
                onClick={() => run(() => removeCtsTemplate(developmentId), "Template removed.")}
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
            {fileName ? "Replace" : "Upload"}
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
        </>
      }
    >
      {fileName ? (
        <p className="flex min-w-0 items-center gap-2 text-[13px]">
          <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">{fileName}</span>
        </p>
      ) : (
        <p className="text-[13px] text-muted-foreground">No template yet.</p>
      )}
      <details className="mt-3 text-[12.5px]">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          Fields
        </summary>
        <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)]">
          {fields.map(([name, label]) => (
            <div key={name} className="contents">
              <dt className="font-mono text-[12px]">{`{${name}}`}</dt>
              <dd className="text-muted-foreground max-sm:mb-1.5">{label}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-muted-foreground">
          Amounts in words: add <span className="font-mono">_words</span>, as in{" "}
          <span className="font-mono">{"{price_words}"}</span>.
        </p>
        <p className="mt-1 text-muted-foreground">
          Leave out an empty one with its comma:{" "}
          <span className="font-mono">{"{#buyer_spouse}, {buyer_spouse}{/buyer_spouse}"}</span>.
        </p>
      </details>
    </Panel>
  );
}
