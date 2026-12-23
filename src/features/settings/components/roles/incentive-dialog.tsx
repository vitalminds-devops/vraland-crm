"use client";

import { Gift } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { MoneyInput } from "@/components/ui/money-input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { notify } from "@/components/ui/toast";
import {
  incentiveSummary,
  incentiveTypeLabels,
  incentiveTypes,
  type IncentiveType,
} from "@/features/deals/lib/incentive";

import { setRoleIncentive } from "../../actions/incentive.actions";

type Role = {
  id: string;
  name: string;
  incentiveType: string | null;
  incentiveAmount: string | null;
  incentiveTarget: number | null;
};

/** A role's incentive on top of its commission: shown as a short summary, set in a dialog. */
export function IncentiveButton({ role }: { role: Role }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<IncentiveType | "">("");
  const [amount, setAmount] = useState("");
  const [target, setTarget] = useState("");
  const [pending, start] = useTransition();
  const summary = incentiveSummary({
    type: role.incentiveType,
    amount: role.incentiveAmount === null ? null : Number(role.incentiveAmount),
    target: role.incentiveTarget,
  });

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`${role.name} incentive`}
        className="h-9 max-w-full justify-start gap-1.5 px-2 font-normal"
        onClick={() => {
          setType((role.incentiveType as IncentiveType | null) ?? "");
          setAmount(role.incentiveAmount === null ? "" : String(Number(role.incentiveAmount)));
          setTarget(role.incentiveTarget === null ? "" : String(role.incentiveTarget));
          setOpen(true);
        }}
      >
        <Gift aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        <span className={summary ? "truncate tabular-nums" : "text-muted-foreground"}>
          {summary ?? "Add"}
        </span>
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={`${role.name} incentive`}>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await setRoleIncentive(
                type
                  ? {
                      id: role.id,
                      type,
                      amount: Number(amount.replace(/,/g, "")),
                      target: type === "target" ? Number(target) : null,
                    }
                  : { id: role.id, type: null },
              );
              if (!result.success) {
                notify(result.error.message || "Couldn't save.", "error");
                return;
              }
              setOpen(false);
              notify("Incentive saved.", "success");
              router.refresh();
            });
          }}
        >
          <label className="grid gap-1.5 text-sm font-medium">
            Type
            <NativeSelect
              value={type}
              onChange={(event) => setType(event.target.value as IncentiveType | "")}
            >
              <NativeSelectOption value="">None</NativeSelectOption>
              {incentiveTypes.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {incentiveTypeLabels[value]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          {type && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">
                {type === "percent" ? "Percent (%)" : "Amount (₱)"}
                {type === "percent" ? (
                  <Input
                    required
                    type="number"
                    inputMode="decimal"
                    min={0.01}
                    max={100}
                    step={0.01}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                ) : (
                  <MoneyInput required value={amount} onValueChange={setAmount} />
                )}
              </label>
              {type === "target" && (
                <label className="grid gap-1.5 text-sm font-medium">
                  Sales in a month
                  <Input
                    required
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={1000}
                    step={1}
                    value={target}
                    onChange={(event) => setTarget(event.target.value)}
                  />
                </label>
              )}
            </div>
          )}
          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
