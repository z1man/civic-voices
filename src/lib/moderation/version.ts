import "server-only";
import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { fail, UserFacingError, type ActionResult } from "@/lib/actions";

/**
 * Fingerprint of the text a moderator reviews. Sources put it on their `ModerationItem`, the page sends it back
 * with "Approve", and `setContentStatus` refuses when the author changed the text in between, so an edit nobody
 * read never goes live.
 */
export function contentVersion(...parts: (string | null | undefined)[]): string {
  return createHash("sha256").update(parts.map((part) => part ?? "").join("\u0000")).digest("base64url").slice(0, 22);
}

/** The text isn't what the moderator read. */
export class ContentChangedError extends UserFacingError {
  constructor() {
    super("The author changed this after you opened it. Read the new version, then decide.");
    this.name = "ContentChangedError";
  }
}

/**
 * For `ModerationSource.setStatus`: call it with the version of the row you just locked. An edit that was saved at the
 * same moment as the approval is refused here, after the first check in `setContentStatus` has passed.
 */
export function assertSameVersion(expected: string | undefined, current: string): void {
  if (expected !== undefined && expected !== current) throw new ContentChangedError();
}

/** `fail()` for Server Actions that approve something: when the text had changed, the page also loads the new version. */
export function failFrom(error: UserFacingError): ActionResult<never> {
  if (error instanceof ContentChangedError) refresh();
  return fail(error.message);
}
