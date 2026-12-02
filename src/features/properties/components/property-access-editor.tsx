"use client";

import { Check, Loader2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Select } from "@/components/ui/toolbar-helpers";
import { notify } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import {
  clearPropertyGrant,
  grantEveryProperty,
  setPropertyGrant,
} from "../actions/property-access.actions";
import { unitImageUrl } from "../lib/floor-image";
import { fitPlacements, type FloorLayout, type UnitDesign } from "../lib/floor-layout";
import { ParkingPicker } from "./parking-picker";
import { InventoryBrowser } from "./inventory-browser";
import type { UnitGroup } from "../lib/sections";
import { describeTargets } from "../lib/access-summary";
import { AccessPeople, type AccessGrantEntry } from "./access-people";

export function PropertyAccessEditor({
  propertyId,
  propertyTitle,
  users,
  grants,
  selectedUserId,
  floors,
  units,
  unitDesigns,
  parkingSlots,
  grant,
  canGrantEveryProperty,
  readOnly = false,
}: {
  propertyId: string;
  propertyTitle: string;
  /** The people this caller may grant to — the same predicate the action checks. */
  users: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  }[];
  /** Everyone who already has access to this property, and how much of it. */
  grants: AccessGrantEntry[];
  selectedUserId: string | null;
  floors: {
    id: string;
    label: string;
    unitCount: number;
    availableUnits: number;
    hasAccess: boolean;
    /** The designed floor, picked from by clicking its units. */
    layout?: FloorLayout | null;
  }[];
  units: {
    id: string;
    code: string;
    status: string;
    floorId: string;
    imageStorageKey: string | null;
    accessible: boolean;
    group?: UnitGroup | null;
  }[];
  /** Unit type designs by type id, drawn on designed floors. */
  unitDesigns: Record<string, UnitDesign>;
  /** Every parking slot; `accessible` marks the ones the caller may give. */
  parkingSlots: {
    id: string;
    code: string;
    status: string;
    accessible: boolean;
    floorId: string | null;
  }[];
  /** The selected user's grant: `null` means they have **no access**. */
  grant: GrantTargets | null;
  /** Administrators only: a bulk grant is the one write no bounded granter can express. */
  canGrantEveryProperty: boolean;
  /** "See everyone's property access" without granting: the roster only. */
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const signature = seedSignature(grant);
  const [seed, setSeed] = useState(signature);
  const [scope, setScope] = useState<GrantScope>(seedScope(grant));
  const [floorIds, setFloorIds] = useState<string[]>(grant?.floorIds ?? []);
  const [unitIds, setUnitIds] = useState<string[]>(grant?.unitIds ?? []);
  const [excludedUnitIds, setExcludedUnitIds] = useState<string[]>(grant?.excludedUnitIds ?? []);
  const [parkingSlotIds, setParkingSlotIds] = useState<string[]>(grant?.parkingSlotIds ?? []);
  const [adding, setAdding] = useState(false);

  if (seed !== signature) {
    setSeed(signature);
    setScope(seedScope(grant));
    setFloorIds(grant?.floorIds ?? []);
    setUnitIds(grant?.unitIds ?? []);
    setExcludedUnitIds(grant?.excludedUnitIds ?? []);
    setParkingSlotIds(grant?.parkingSlotIds ?? []);
  }

  const selectedUser = users.find((user) => user.id === selectedUserId) ?? null;
  const grantedIds = new Set(grants.map((entry) => entry.userId));

  const selectUser = (userId: string | null) =>
    router.push(
      userId
        ? `/properties/${propertyId}/access?user=${userId}`
        : `/properties/${propertyId}/access`,
      { scroll: false },
    );

  const [activeFloorId, setActiveFloorId] = useState<string | null>(floors[0]?.id ?? null);
  const shownFloorId =
    activeFloorId && floors.some((floor) => floor.id === activeFloorId)
      ? activeFloorId
      : (floors[0]?.id ?? null);

  const building = {
    id: propertyId,
    title: propertyTitle,
    availableUnits: floors.reduce((sum, floor) => sum + floor.availableUnits, 0),
    totalUnits: floors.reduce((sum, floor) => sum + floor.unitCount, 0),
    floors: floors.map((floor) => ({
      id: floor.id,
      label: floor.label,
      availableUnits: floor.availableUnits,
      totalUnits: floor.unitCount,
      hasAccess: floor.hasAccess,
    })),
  };

  const floorOfUnit = new Map(units.map((unit) => [unit.id, unit.floorId] as const));
  const isGranted = (unitId: string) =>
    scope === "everything" ||
    (!excludedUnitIds.includes(unitId) &&
      (unitIds.includes(unitId) || floorIds.includes(floorOfUnit.get(unitId) ?? "")));

  const tick = () => {
    setScope("selected");
  };
  const selectScope = (next: GrantScope) => {
    setScope(next);
    if (next === "everything") {
      setFloorIds([]);
      setUnitIds([]);
      setExcludedUnitIds([]);
      setParkingSlotIds([]);
    }
  };
  const unitsOn = (floorIdsToTest: string[]) =>
    units.filter((unit) => floorIdsToTest.includes(unit.floorId)).map((unit) => unit.id);
  const blockedUnitsOn = (ids: string[]) =>
    units
      .filter(
        (unit) => ids.includes(unit.floorId) && (unit.status !== "available" || !unit.accessible),
      )
      .map((unit) => unit.id);

  const toggleFloor = (floorId: string) => {
    tick();
    const giving = !floorIds.includes(floorId);
    setFloorIds((current) =>
      giving ? [...current, floorId] : current.filter((id) => id !== floorId),
    );
    const affected = new Set(unitsOn([floorId]));
    if (!giving) setUnitIds((current) => current.filter((id) => !affected.has(id)));
    setExcludedUnitIds((current) => [
      ...new Set([
        ...current.filter((id) => !affected.has(id)),
        ...(giving ? blockedUnitsOn([floorId]) : []),
      ]),
    ]);
  };
  const toggleBuilding = () => {
    tick();
    const ids = floors.map((floor) => floor.id);
    const eligible = units.filter(
      (unit) => unit.accessible && (unit.status === "available" || isGranted(unit.id)),
    );
    const giving = !(eligible.length
      ? eligible.every((unit) => isGranted(unit.id))
      : ids.every((id) => floorIds.includes(id)));
    setFloorIds((current) => {
      return giving
        ? [...new Set([...current, ...ids])]
        : current.filter((id) => !ids.includes(id));
    });
    const affected = new Set(unitsOn(ids));
    if (!giving) setUnitIds((current) => current.filter((id) => !affected.has(id)));
    setExcludedUnitIds((current) => [
      ...new Set([
        ...current.filter((id) => !affected.has(id)),
        ...(giving ? blockedUnitsOn(ids) : []),
      ]),
    ]);
  };
  const setUnitsSelected = (ids: string[], selected: boolean) => {
    if (selected)
      ids = ids.filter((id) =>
        units.some((unit) => unit.id === id && unit.status === "available" && unit.accessible),
      );
    tick();
    const affected = new Set(ids);
    setUnitIds((current) =>
      selected ? [...new Set([...current, ...ids])] : current.filter((id) => !affected.has(id)),
    );
    setExcludedUnitIds((current) => {
      const kept = current.filter((id) => !affected.has(id));
      if (selected) return kept;
      const givenAway = new Set(unitsOn(floorIds));
      return [...new Set([...kept, ...ids.filter((id) => givenAway.has(id))])];
    });
  };
  const toggleParking = (slotId: string) => {
    const slot = parkingSlots.find((item) => item.id === slotId);
    if (
      !slot ||
      (!parkingSlotIds.includes(slotId) && (!slot.accessible || slot.status !== "available"))
    )
      return;
    tick();
    setParkingSlotIds((current) =>
      current.includes(slotId) ? current.filter((id) => id !== slotId) : [...current, slotId],
    );
  };
  const toggleUnit = (unitId: string) => {
    tick();
    const onGivenFloor = floorIds.includes(units.find((unit) => unit.id === unitId)?.floorId ?? "");
    const heldBack = excludedUnitIds.includes(unitId);
    const named = unitIds.includes(unitId);
    const granted = !heldBack && (named || onGivenFloor);
    const unit = units.find((item) => item.id === unitId);
    if (!unit || (!granted && (!unit.accessible || unit.status !== "available"))) return;

    if (granted) {
      setUnitIds((current) => current.filter((id) => id !== unitId));
      setExcludedUnitIds((current) =>
        onGivenFloor ? [...new Set([...current, unitId])] : current.filter((id) => id !== unitId),
      );
      return;
    }

    setExcludedUnitIds((current) => current.filter((id) => id !== unitId));
    if (!onGivenFloor) setUnitIds((current) => [...new Set([...current, unitId])]);
  };

  const run = (
    fn: () => Promise<{ success: boolean; error?: { message: string } }>,
    after?: string,
  ) =>
    startTransition(async () => {
      const result = await fn();
      if (result.success) {
        notify(after ?? "Saved.", "success");
        router.refresh();
        return;
      }
      notify(result.error?.message ?? "Couldn't save. Try again.", "error");
    });

  const close = () => {
    setAdding(false);
    if (selectedUserId) selectUser(null);
  };

  const save = () => {
    if (!selectedUser) return;
    if (scope === "selected" && !floorIds.length && !unitIds.length && !parkingSlotIds.length) {
      run(() => clearPropertyGrant({ propertyId, userId: selectedUser.id }));
      return;
    }
    run(() =>
      setPropertyGrant({
        propertyId,
        userId: selectedUser.id,
        floorIds: scope === "selected" ? floorIds : [],
        unitIds: scope === "selected" ? unitIds : [],
        excludedUnitIds: scope === "selected" ? excludedUnitIds : [],
        parkingSlotIds: scope === "selected" ? parkingSlotIds : [],
      }),
    );
  };

  const editing = !readOnly && (selectedUser || adding);

  return (
    <div className="space-y-4">
      <AccessPeople
        grants={grants}
        selectedUserId={selectedUserId}
        readOnly={readOnly}
        pending={pending}
        // Hidden while the editor is open: it is already the place to give access.
        onAdd={users.length && !editing ? () => setAdding(true) : undefined}
        onChange={selectUser}
        onRemove={(userId) =>
          run(() => clearPropertyGrant({ propertyId, userId }), "Access removed.")
        }
      />

      {editing && (
        <Panel
          title={selectedUser ? `What ${selectedUser.firstName} may see` : "Give access"}
          flush
          actions={
            selectedUser && (
              <div
                role="radiogroup"
                aria-label="What they may see"
                className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5"
              >
                {grantScopes.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={scope === option}
                    disabled={pending}
                    onClick={() => selectScope(option)}
                    className={cn(
                      "rounded-md px-3 py-1 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed",
                      scope === option
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {grantScopeLabels[option]}
                  </button>
                ))}
              </div>
            )
          }
        >
          {!selectedUser ? (
            <label className="flex flex-wrap items-center gap-3 p-4">
              <span className="text-[13px] font-medium">Person</span>
              <Select
                value=""
                onChange={(event) => selectUser(event.target.value || null)}
                className="w-full sm:w-72"
                aria-label="Person"
              >
                <NativeSelectOption value="">Choose a person</NativeSelectOption>
                {users.map((user) => (
                  <NativeSelectOption key={user.id} value={user.id}>
                    {user.firstName} {user.lastName}
                    {grantedIds.has(user.id) ? " · has access" : ""}
                  </NativeSelectOption>
                ))}
              </Select>
            </label>
          ) : !floors.length ? (
            <p className="p-4 text-center text-[13px] text-muted-foreground">No floors yet.</p>
          ) : scope === "everything" ? (
            <p className="p-6 text-center text-[13px] text-muted-foreground">
              Every floor and unit, including new ones.
            </p>
          ) : (
            <InventoryBrowser
              buildings={[building]}
              units={units.map((unit) => ({
                id: unit.id,
                code: unit.code,
                status: unit.status,
                floorId: unit.floorId,
                imageUrl: unitImageUrl(unit),
                photoCount: unit.imageStorageKey ? 1 : 0,
                accessible: unit.accessible,
                group: unit.group,
              }))}
              floorLayouts={Object.fromEntries(
                floors.flatMap((floor) =>
                  floor.layout ? [[floor.id, fitPlacements(floor.layout, unitDesigns)]] : [],
                ),
              )}
              designs={unitDesigns}
              activeFloorId={shownFloorId}
              onActiveFloorChange={setActiveFloorId}
              selectedFloorIds={floorIds}
              selectedUnitIds={unitIds}
              excludedUnitIds={excludedUnitIds}
              onToggleUnit={toggleUnit}
              onToggleFloor={toggleFloor}
              onToggleBuilding={toggleBuilding}
              onSetUnitsSelected={setUnitsSelected}
              disabled={pending}
              emptyLabel="No units yet."
            />
          )}

          {/* Parking is picked with its floor, like the units on it; slots on no floor last. */}
          {selectedUser &&
            scope === "selected" &&
            [
              parkingSlots.filter((slot) => shownFloorId && slot.floorId === shownFloorId),
              parkingSlots.filter((slot) => !slot.floorId),
            ].map(
              (slots, index) =>
                slots.length > 0 && (
                  <div key={index} className="border-t border-border/60 p-4">
                    {index === 1 && (
                      <p className="mb-2 text-[12.5px] text-muted-foreground">
                        Parking without a floor
                      </p>
                    )}
                    <ParkingPicker
                      slots={slots}
                      selectedIds={parkingSlotIds}
                      onToggle={toggleParking}
                      disabled={pending}
                    />
                  </div>
                ),
            )}
        </Panel>
      )}

      {editing && (
        <div className="sticky bottom-0 z-20 max-sm:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-card/95 px-4 py-3 shadow-[0_-4px_16px_#0000000a] backdrop-blur">
          <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
            {selectedUser ? (
              <>
                {selectedUser.firstName} sees{" "}
                <span className="font-medium text-foreground">
                  {accessSummary(scope, floors, floorIds, unitIds, excludedUnitIds, parkingSlotIds)}
                </span>
              </>
            ) : (
              "Choose a person first"
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            {selectedUser && canGrantEveryProperty && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() =>
                  run(
                    () => grantEveryProperty({ userId: selectedUser.id }),
                    `Every property given to ${selectedUser.firstName}.`,
                  )
                }
                className="gap-1.5"
              >
                <Users aria-hidden="true" className="size-3.5" />
                Give every property
              </Button>
            )}
            <Button type="button" variant="secondary" disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!selectedUser || pending}
              onClick={save}
              className="gap-2 max-sm:flex-1"
            >
              {pending ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Check aria-hidden="true" className="size-4" />
              )}
              {grant ? "Save access" : "Give access"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The two shapes access can take. */
const grantScopes = ["everything", "selected"] as const;
type GrantScope = (typeof grantScopes)[number];

const grantScopeLabels: Record<GrantScope, string> = {
  everything: "Whole property",
  selected: "Some floors and units",
};

function accessSummary(
  scope: GrantScope,
  floors: { id: string; label: string }[],
  floorIds: string[],
  unitIds: string[],
  excludedUnitIds: string[],
  parkingSlotIds: string[],
): string {
  if (scope === "everything") return "Whole property";
  if (!floorIds.length && !unitIds.length && !parkingSlotIds.length) return "Nothing yet";
  const granted = describeTargets(
    { floorCount: floorIds.length, unitCount: unitIds.length },
    floors.filter((floor) => floorIds.includes(floor.id)),
    parkingSlotIds.length,
  );
  if (!excludedUnitIds.length) return granted;
  const held = excludedUnitIds.length;
  return `${granted}, less ${held} ${held === 1 ? "unit" : "units"} held back`;
}

type GrantTargets = {
  floorIds: string[];
  unitIds: string[];
  excludedUnitIds: string[];
  parkingSlotIds: string[];
};

function seedScope(grant: GrantTargets | null) {
  if (!grant) return "everything" as const;
  return grant.floorIds.length || grant.unitIds.length || grant.parkingSlotIds.length
    ? ("selected" as const)
    : ("everything" as const);
}

function seedSignature(grant: GrantTargets | null) {
  if (!grant) return "none";
  return `g:${grant.floorIds.join(",")}|u:${grant.unitIds.join(",")}|x:${grant.excludedUnitIds.join(",")}|p:${grant.parkingSlotIds.join(",")}`;
}
