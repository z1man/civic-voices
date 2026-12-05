import { z } from "zod";

/** Standard return type for Server Actions (serializable). */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: Record<string, string[] | undefined>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

/** Parse FormData (or a plain object) with a zod schema, producing an ActionResult on failure. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  input: FormData | Record<string, unknown>,
): { success: true; data: z.infer<S> } | { success: false; result: ActionResult<never> } {
  const raw = input instanceof FormData ? Object.fromEntries(input.entries()) : input;
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { success: true, data: parsed.data };
  const flat = z.flattenError(parsed.error);
  return {
    success: false,
    result: fail(flat.formErrors[0] ?? "Please check the highlighted fields.", flat.fieldErrors as Record<string, string[] | undefined>),
  };
}

/** Thrown by services for expected, user-facing failures (convert to `fail(err.message)` in actions). */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
