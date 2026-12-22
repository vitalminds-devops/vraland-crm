"use client";

import { cn } from "@/lib/utils/cn";
import { ArrowLeftRight, CopyPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { notify } from "@/components/ui/toast";
import { PropertyFloorUnitSelector } from "@/features/properties";
import {
  addOpportunityForContact,
  changeOpportunityUnits,
  getOpportunityDraft,
  getOpportunityEstimate,
} from "../actions/opportunity.actions";
import type { OpportunityDraft } from "../queries/opportunity.queries";
import { EstimateTable } from "./opportunity-estimate";
import { OpportunityParkingSelector } from "./opportunity-parking-selector";

const field =
  "w-full rounded-lg border border-border/60 bg-background px-3 py-2 pr-9 text-base outline-none sm:text-sm transition-all hover:border-border focus-visible:ring-2 focus-visible:ring-primary/25";

/** Opens another opportunity for the same client, for a unit in another tower or development. */
export function AddOpportunityButton({ dealId }: { dealId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className="gap-1.5"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("Open another opportunity for this contact? It starts in Leads."))
          return;
        startTransition(async () => {
          const result = await addOpportunityForContact(dealId);
          if (!result.success) return void notify(result.error.message, "error");
          notify("New opportunity opened.", "success");
          router.push(`/deals/${result.data.id}`);
        });
      }}
    >
      <CopyPlus aria-hidden="true" className="size-4" />
      {pending ? "Opening…" : "Add opportunity"}
    </Button>
  );
}

/** Adds units to an open opportunity, or moves it to other units, tower or development. */
export function ChangeUnitsButton({ dealId }: { dealId: string }) {
  const [open, setOpen] = useState(false);
  const title = "Add or change unit";
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1.5"
        onClick={() => setOpen(true)}
      >
        <ArrowLeftRight aria-hidden="true" className="size-4" />
        {title}
      </Button>
      {open && <ChangeUnitsDialog dealId={dealId} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

function ChangeUnitsDialog({
  dealId,
  title,
  onClose,
}: {
  dealId: string;
  title: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<OpportunityDraft | null>(null);
  const [failed, setFailed] = useState(false);
  const [developmentId, setDevelopmentId] = useState("");
  const [propertyId, setBuildingId] = useState<string | null>(null);
  const [unitIds, setUnitIds] = useState<string[]>([]);
  const [parking, setParking] = useState<{ propertyId: string | null; ids: string[] }>({
    propertyId: null,
    ids: [],
  });
  const parkingSlotIds = parking.propertyId === propertyId ? parking.ids : [];
  const [estimate, setEstimate] = useState<{
    key: string;
    result: Awaited<ReturnType<typeof getOpportunityEstimate>>;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    getOpportunityDraft(dealId)
      .then((loaded) => {
        if (!live) return;
        if (!loaded) return setFailed(true);
        setDraft(loaded);
        setDevelopmentId(loaded.developmentId);
        setBuildingId(loaded.propertyId);
        setUnitIds(loaded.unitIds);
        setParking({ propertyId: loaded.propertyId, ids: loaded.parkingSlotIds ?? [] });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [dealId]);

  const selection = { developmentId, propertyId: propertyId ?? "", unitIds, parkingSlotIds };
  const key = JSON.stringify(selection);
  const current = estimate?.key === key ? estimate.result : null;
  // Parking alone is a sale too, as in Move to Opportunity.
  const picked = unitIds.length > 0 || parkingSlotIds.length > 0;
  useEffect(() => {
    if (!propertyId || !picked) return;
    let live = true;
    getOpportunityEstimate(JSON.parse(key), dealId)
      .then((result) => live && setEstimate({ key, result }))
      .catch(
        () =>
          live &&
          setEstimate({
            key,
            result: { success: false, message: "Couldn't load the total." },
          }),
      );
    return () => {
      live = false;
    };
  }, [key, propertyId, picked, dealId]);

  const save = () =>
    startTransition(async () => {
      const result = await changeOpportunityUnits({ dealId, ...selection });
      if (!result.success) return void notify(result.error.message, "error");
      notify("Units changed.", "success");
      router.refresh();
      onClose();
    });

  return (
    <Dialog open onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
          <DialogPopup
            aria-describedby={undefined}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-xl border border-border/60 bg-card p-5 shadow-2xl"
          >
            <header className="flex items-start justify-between gap-3">
              <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
              <DialogClose
                aria-label="Close"
                className="-mt-1 -mr-1 grid size-8 place-content-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X aria-hidden="true" className="size-4" />
              </DialogClose>
            </header>
            {failed ? (
              <p className="mt-4 text-sm text-destructive">Couldn’t load this opportunity.</p>
            ) : !draft ? (
              <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
            ) : (
              <div className="mt-4 grid gap-4">
                <label className="grid gap-1.5 text-sm font-medium">
                  Development
                  <NativeSelect
                    value={developmentId}
                    onChange={(event) => {
                      setDevelopmentId(event.target.value);
                      setBuildingId(null);
                      setUnitIds([]);
                    }}
                    className={field}
                    disabled={pending}
                  >
                    <NativeSelectOption value="">Select development</NativeSelectOption>
                    {draft.developments.map((development) => (
                      <NativeSelectOption key={development.id} value={development.id}>
                        {development.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </label>
                {developmentId && (
                  <PropertyFloorUnitSelector
                    key={developmentId}
                    developmentId={developmentId}
                    initialUnitIds={developmentId === draft.developmentId ? draft.unitIds : []}
                    initialFloorId={developmentId === draft.developmentId ? draft.floorId : null}
                    initialBuildingId={
                      developmentId === draft.developmentId ? draft.propertyId : null
                    }
                    unitIds={unitIds}
                    onBuildingChange={setBuildingId}
                    onUnitsChange={setUnitIds}
                    selectClassName={field}
                    disabled={pending}
                    floorExtras={(floorId) =>
                      propertyId && (
                        <OpportunityParkingSelector
                          key={propertyId}
                          developmentId={developmentId}
                          propertyId={propertyId}
                          floorId={floorId}
                          selectedIds={parkingSlotIds}
                          dealId={dealId}
                          onChange={(ids) => setParking({ propertyId, ids })}
                          disabled={pending}
                        />
                      )
                    }
                  />
                )}
                {/* The same lines and totals as Move to Opportunity, House improvement included. */}
                <div
                  className="rounded-lg border border-primary/20 bg-primary/5 p-4"
                  aria-live="polite"
                >
                  <h3 className="text-sm font-semibold">New total</h3>
                  {current?.success ? (
                    <EstimateTable estimate={current} />
                  ) : (
                    <p
                      className={cn(
                        "mt-2 text-sm",
                        current ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {current && !current.success
                        ? current.message
                        : propertyId && picked
                          ? "Calculating…"
                          : "Select a unit or parking"}
                    </p>
                  )}
                  {parking.ids.length > 0 && parking.propertyId !== propertyId && (
                    <p role="alert" className="mt-2 text-sm text-destructive">
                      Parking cleared: it belongs to another property.
                    </p>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">
                    Old units go back to Available. Payments stay on the bill.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <DialogClose className={buttonVariants({ variant: "ghost" })}>Cancel</DialogClose>
                  <Button type="button" onClick={save} disabled={pending || !current?.success}>
                    {pending ? "Saving…" : "Save"}
                  </Button>
                </div>
              </div>
            )}
          </DialogPopup>
        </DialogOverlay>
      </DialogPortal>
    </Dialog>
  );
}
