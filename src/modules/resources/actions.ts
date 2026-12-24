"use server";

import "server-only";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { failFrom } from "@/lib/moderation/version";
import { rateLimit } from "@/lib/rate-limit";
import { plural } from "@/lib/text";
import { RESOURCE_TYPE, type MarkKind } from "./constants";
import { moderationSources } from "./moderation";
import {
  addToCollection, checkLink, deleteCollection, deleteOwnResource, DuplicateLinkError, markChecked, moveCollection, moveCollectionItem,
  removeFromCollection, saveClubResource, saveCollection, setCollectionPublished, setFeatured, setMark, shareResource, updateOwnResource,
  type MarkResult, type SavedResource,
} from "./mutations";
import { revalidateLibrary } from "./revalidate";
import { collectionInputSchema, resourceInputSchema, reviewInputSchema, urlCheckSchema } from "./validation";

export type DuplicateLink = { message: string; existing: { id: string; title: string } | null };

type Saved = SavedResource & { created: boolean };
/** `duplicate` points to the resource that already has this link, so the form can offer to open it. */
export type ResourceFormState = (ActionResult<Saved> & { duplicate?: DuplicateLink }) | null;
export type CollectionFormState = ActionResult<{ id: string; created: boolean }> | null;

const MINUTE = 60;
const LIMITS = {
  share: { limit: 10, windowSec: 60 * MINUTE },
  edit: { limit: 30, windowSec: 10 * MINUTE },
  mark: { limit: 120, windowSec: 5 * MINUTE },
  check: { limit: 40, windowSec: 10 * MINUTE },
  manage: { limit: 150, windowSec: 10 * MINUTE },
} as const;

const waitText = (seconds: number) => (seconds < 90 ? plural(seconds, "second") : plural(Math.ceil(seconds / 60), "minute"));

/** Authenticate, rate-limit, run, refresh the pages, and turn expected failures into friendly results. */
async function perform<T>(
  scope: keyof typeof LIMITS,
  task: (actor: SessionUser) => Promise<ActionResult<T>>,
  opts: { refresh?: boolean } = {},
): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    const rate = await rateLimit(`resources:${scope}:${actor.id}`, LIMITS[scope]);
    if (!rate.ok) return fail(`That's a lot at once. Please try again in ${waitText(rate.retryAfterSec)}.`);
    const result = await task(actor);
    if (opts.refresh !== false) revalidateLibrary();
    return result;
  } catch (error) {
    if (error instanceof UserFacingError) return failFrom(error);
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

const entry = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
};

function resourceFields(form: FormData) {
  const format = entry(form, "format");
  return {
    format,
    kind: entry(form, "kind"),
    topic: entry(form, "topic"),
    title: entry(form, "title") ?? "",
    description: entry(form, "description") ?? "",
    audience: entry(form, "audience") ?? "",
    ...(format === "page" ? { body: entry(form, "body") ?? "" } : { url: entry(form, "url") ?? "" }),
  };
}

/** What the edit form was opened with. A form that doesn't say is refused like an outdated one. */
const openedVersion = (form: FormData) => ({ expectedVersion: entry(form, "version") ?? "" });

/** Shared by the member and the staff form: field errors first, then the write, then a pointer to a duplicate. */
async function saveForm(
  form: FormData,
  scope: "share" | "edit" | "manage",
  write: (actor: SessionUser, input: unknown) => Promise<Saved>,
  message: (saved: Saved) => string,
): Promise<ResourceFormState> {
  const parsed = parseForm(resourceInputSchema, resourceFields(form));
  if (!parsed.success) return parsed.result;
  let duplicate: DuplicateLink | undefined;
  const result = await perform(scope, async (actor) => {
    try {
      const saved = await write(actor, parsed.data);
      return ok(saved, message(saved));
    } catch (error) {
      if (!(error instanceof DuplicateLinkError)) throw error;
      duplicate = { message: error.message, existing: error.existing };
      return fail(error.message, { url: [error.message] });
    }
  });
  return duplicate ? { ...result, duplicate } : result;
}

export async function shareResourceAction(_previous: ResourceFormState, form: FormData): Promise<ResourceFormState> {
  return saveForm(
    form,
    "share",
    async (actor, input) => ({ ...(await shareResource(actor, input)), created: true }),
    () => "Thank you for sharing! We'll tell you when it's approved.",
  );
}

export async function updateResourceAction(_previous: ResourceFormState, form: FormData): Promise<ResourceFormState> {
  return saveForm(
    form,
    "edit",
    async (actor, input) => ({ ...(await updateOwnResource(actor, form.get("id"), input, openedVersion(form))), created: false }),
    (saved) => (saved.status === "pending" ? "Saved. It's waiting for approval." : "Nothing changed, so it stays as it was."),
  );
}

export async function deleteResourceAction(id: string): Promise<ActionResult> {
  // The form leaves the page right after this. Refreshing it first would flash "not found".
  return perform(
    "edit",
    async (actor) => {
      await deleteOwnResource(actor, id);
      return ok(undefined, "Deleted.");
    },
    { refresh: false },
  );
}

export async function setMarkAction(input: { itemId: string; kind: MarkKind; active: boolean }): Promise<ActionResult<MarkResult>> {
  return perform("mark", async (actor) => ok(await setMark(actor, input)));
}

/** The form asks about a link before the member writes anything about it. */
export async function checkLinkAction(input: { url: string; exceptId?: string }): Promise<ActionResult<{ host: string; duplicate: DuplicateLink | null }>> {
  const parsed = urlCheckSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Paste the full address, starting with https://.");
  return perform(
    "check",
    async (actor) => {
      const { host, duplicate } = await checkLink(actor, parsed.data);
      return ok({ host, duplicate: duplicate ? { message: duplicate.message, existing: duplicate.existing } : null });
    },
    { refresh: false },
  );
}

// ---------------------------------------------------------------------------------------------
// Staff: resources
// ---------------------------------------------------------------------------------------------

export async function saveClubResourceAction(_previous: ResourceFormState, form: FormData): Promise<ResourceFormState> {
  return saveForm(
    form,
    "manage",
    (actor, input) => saveClubResource(actor, entry(form, "id") ?? null, input, openedVersion(form)),
    ({ status, created }) => {
      if (status === "pending") return "Saved. Another leader or the advisor will approve it.";
      return created ? "Added to the library." : "Changes saved.";
    },
  );
}

export async function setFeaturedAction(id: string, featured: boolean): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await setFeatured(actor, { id, featured });
    return ok(undefined, featured ? "It's a staff pick now." : "Removed from the staff picks.");
  });
}

export async function markCheckedAction(id: string): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await markChecked(actor, id);
    return ok(undefined, "Marked as checked this month.");
  });
}

const REVIEW_MESSAGES = {
  published: "It's in the library now.",
  hidden: "Archived. Members can't see it anymore.",
  rejected: "Not approved. It stays out of the library.",
} as const;

/**
 * Approve, archive, restore or turn down a resource from its own page or from the staff list. It goes through the
 * shared queue, which checks `version`, writes the audit log and tells the person who shared it.
 */
export async function reviewResourceAction(input: { id: string; status: string; version: string; note?: string }): Promise<ActionResult> {
  const parsed = reviewInputSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "That resource could not be found.");
  const { id, status, version, note } = parsed.data;
  return perform("manage", async (actor) => {
    const { setContentStatus } = await import("@/lib/moderation/queue");
    await setContentStatus(actor, RESOURCE_TYPE, id, status, note, { sources: moderationSources, expectedVersion: version });
    return ok(undefined, REVIEW_MESSAGES[status]);
  });
}

// ---------------------------------------------------------------------------------------------
// Staff: collections
// ---------------------------------------------------------------------------------------------

export async function saveCollectionAction(_previous: CollectionFormState, form: FormData): Promise<CollectionFormState> {
  const parsed = parseForm(collectionInputSchema, {
    ...(entry(form, "id") ? { id: entry(form, "id") } : {}),
    title: entry(form, "title") ?? "",
    description: entry(form, "description") ?? "",
    emoji: entry(form, "emoji"),
    tone: entry(form, "tone"),
  });
  if (!parsed.success) return parsed.result;
  return perform("manage", async (actor) => {
    const { id, created } = await saveCollection(actor, parsed.data);
    return ok({ id, created }, created ? "Collection created as a draft. Add resources, then publish it." : "Changes saved.");
  });
}

export async function setCollectionPublishedAction(id: string, published: boolean): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await setCollectionPublished(actor, { id, published });
    return ok(undefined, published ? "Published. Members can open it now." : "Back to a draft. Members can't see it.");
  });
}

export async function moveCollectionAction(id: string, direction: "up" | "down"): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await moveCollection(actor, { id, direction });
    return ok(undefined);
  });
}

export async function deleteCollectionAction(id: string): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await deleteCollection(actor, id);
    return ok(undefined, "Collection deleted. Its resources are still in the library.");
  });
}

export async function addToCollectionAction(collectionId: string, itemId: string): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await addToCollection(actor, { collectionId, itemId });
    return ok(undefined, "Added to the collection.");
  });
}

export async function removeFromCollectionAction(collectionId: string, itemId: string): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await removeFromCollection(actor, { collectionId, itemId });
    return ok(undefined, "Removed from the collection.");
  });
}

export async function moveCollectionItemAction(collectionId: string, itemId: string, direction: "up" | "down"): Promise<ActionResult> {
  return perform("manage", async (actor) => {
    await moveCollectionItem(actor, { collectionId, itemId, direction });
    return ok(undefined);
  });
}
