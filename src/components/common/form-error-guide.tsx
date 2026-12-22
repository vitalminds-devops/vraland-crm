"use client";

import { useEffect } from "react";

import { notify } from "@/components/ui/toast";
import { checkFieldsMessage, focusFirstInvalid, invalidFields } from "@/lib/utils/focus-invalid";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const NATIVE_MARK = "data-native-invalid";

/**
 * One place for every form: when a submit is blocked, move to the first wrong field and say how
 * many need a look. Native `required` checks are caught by the `invalid` event; react-hook-form
 * marks fields (aria-invalid / FormField) after its async validation, so those are read just after submit.
 */
export function FormErrorGuide() {
  useEffect(() => {
    let pending: Control[] = [];

    function summarize(count: number, description?: string) {
      notify(checkFieldsMessage(count), "warning", { id: "form-check", description });
    }

    function onInvalid(event: Event) {
      const field = event.target as Control;
      event.preventDefault(); // our ring + message replace the browser bubble, which sticky bars can hide
      if (!field.hasAttribute("aria-invalid")) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute(NATIVE_MARK, "");
      }
      if (pending.push(field) > 1) return;
      queueMicrotask(() => {
        const fields = pending;
        pending = [];
        const first = fields[0]!;
        focusFirstInvalid(document, [first]);
        const label = first.labels?.[0]?.textContent?.replace("*", "").trim();
        const message = first.validationMessage;
        summarize(fields.length, label ? `${label}: ${message}` : message);
      });
    }

    function onEdit(event: Event) {
      const field = event.target as Control;
      if (field.hasAttribute?.(NATIVE_MARK) && field.validity.valid) {
        field.removeAttribute("aria-invalid");
        field.removeAttribute(NATIVE_MARK);
      }
    }

    function onSubmit(event: Event) {
      const form = event.target as HTMLFormElement;
      // shortcut: waits a fixed beat for react-hook-form's async resolver; raise it if a schema validates slower.
      window.setTimeout(() => {
        if (!form.isConnected) return;
        const fields = invalidFields(form);
        if (!fields.length) return;
        focusFirstInvalid(form, fields);
        summarize(fields.length);
      }, 150);
    }

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);
  return null;
}
