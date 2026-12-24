import { z } from "zod";
import { SIGNED_OUT_MESSAGE } from "./signed-out";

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

/** The session ended while the page was open (see `src/proxy.ts`). */
export function isSignedOut(error: unknown): boolean {
  return error instanceof Error && error.message === SIGNED_OUT_MESSAGE;
}

/** This page is older than the last release, which gave every Server Action a new id: the server doesn't know the old ones. */
export function isOutdatedPage(error: unknown): boolean {
  return error instanceof Error && error.name === "UnrecognizedActionError";
}

/**
 * What to tell someone when calling a Server Action threw instead of answering, for the `catch` around the call.
 * Redirects, "not found" and errors on the server carry a digest. React and Next handle those, so they are thrown again.
 */
export function noAnswerMessage(error: unknown): string {
  if (error && typeof error === "object" && "digest" in error) throw error;
  if (isSignedOut(error)) return SIGNED_OUT_MESSAGE;
  return isOutdatedPage(error)
    ? "The site was updated while this page was open. Copy anything you want to keep, then reload the page."
    : "That didn't go through. Check your connection, then try again.";
}

/**
 * The answer of a Server Action, or an ordinary failure when none came. Thrown inside a transition, a lost connection
 * would replace the whole page with the error screen, together with everything that was typed.
 *
 *   const result = await tryAction(markAllNotificationsReadAction());
 */
export async function tryAction<R>(call: R | Promise<R>): Promise<R> {
  try {
    return await call;
  } catch (error) {
    return fail(noAnswerMessage(error)) as R;
  }
}

/** The same for `useActionState`: `useActionState(keepForm(saveAction), null)`. */
export function keepForm<State>(action: (previous: Awaited<State>, form: FormData) => State | Promise<State>) {
  return async (previous: Awaited<State>, form: FormData): Promise<Awaited<State>> => tryAction(action(previous, form) as Promise<Awaited<State>>);
}

/** Thrown by services for expected, user-facing failures (convert to `fail(err.message)` in actions). */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
