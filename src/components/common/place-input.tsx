"use client";

import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

/**
 * A province or city abroad: picked from its list, or typed when there is none. While the list
 * loads, or until the place above it is picked, the field waits with `waiting` as its prompt.
 */
export function PlaceInput({
  list,
  value,
  onChange,
  prompt,
  waiting,
  selectClassName,
  inputClassName,
  ...props
}: {
  /** null while loading; empty when there is no list. */
  list: string[] | null;
  value: string;
  onChange: (value: string) => void;
  prompt: string;
  waiting?: string;
  selectClassName?: string;
  inputClassName?: string;
  name: string;
  required?: boolean;
  "aria-describedby"?: string;
}) {
  if (list && !list.length && !waiting)
    return (
      <Input
        {...props}
        value={value}
        maxLength={120}
        className={inputClassName}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  // A place saved before the lists existed stays choosable.
  const options = list && value && !list.includes(value) ? [value, ...list] : (list ?? []);
  return (
    <NativeSelect
      {...props}
      value={value}
      disabled={!list || Boolean(waiting)}
      className={selectClassName}
      onChange={(event) => onChange(event.target.value)}
    >
      <NativeSelectOption value="">
        {list && !waiting ? prompt : (waiting ?? "Loading…")}
      </NativeSelectOption>
      {options.map((name) => (
        <NativeSelectOption key={name} value={name}>
          {name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
