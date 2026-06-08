// Shared types/helpers for server-action-backed forms.
import { z } from "zod";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

export const EMPTY_FORM_STATE: FormState = {};

/** Turn a ZodError into a flat { field: message } map for the UI. */
export function zodFieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Coerce a FormData numeric field. Returns NaN if blank/invalid. */
export function num(v: FormDataEntryValue | null): number {
  if (v === null || v === "") return NaN;
  return Number(v);
}

export function str(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v.trim() : "";
}

export function optStr(v: FormDataEntryValue | null): string | null {
  const s = str(v);
  return s === "" ? null : s;
}

export function bool(v: FormDataEntryValue | null): boolean {
  return v === "on" || v === "true" || v === "1";
}
