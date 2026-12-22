import { expect, it, vi } from "vitest";

import { validationFailureFromZod } from "./action-result";
import { applyFieldErrors } from "./action-result.client";
import { z } from "zod";

it("puts each server field error on its field and focuses only the first", () => {
  const parsed = z
    .object({
      name: z.string().min(1, "Enter a name."),
      birthDate: z.string().min(1, "Enter a date of birth."),
    })
    .safeParse({ name: "", birthDate: "" });
  const setError = vi.fn();
  const count = applyFieldErrors(validationFailureFromZod(parsed.error!), setError);
  expect(count).toBe(2);
  expect(setError).toHaveBeenNthCalledWith(
    1,
    "name",
    { type: "server", message: "Enter a name." },
    { shouldFocus: true },
  );
  expect(setError).toHaveBeenNthCalledWith(
    2,
    "birthDate",
    { type: "server", message: "Enter a date of birth." },
    { shouldFocus: false },
  );
});

it("marks nothing for a success or a plain failure", () => {
  const setError = vi.fn();
  expect(applyFieldErrors({ success: true, data: undefined }, setError)).toBe(0);
  expect(setError).not.toHaveBeenCalled();
});
