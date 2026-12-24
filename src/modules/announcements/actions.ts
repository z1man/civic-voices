"use server";

import "server-only";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import { plural } from "@/lib/text";
import { STAFF_ONLY } from "./access";
import type { AnnouncementPhase } from "./constants";
import {
  acknowledgeAnnouncement,
  archiveAnnouncement,
  ConfirmedMeanwhile,
  deleteAnnouncement,
  FieldError,
  markAllAnnouncementsRead,
  markAnnouncementRead,
  publishAnnouncement,
  removeAnnouncementBanner,
  restoreAnnouncement,
  saveAnnouncement,
  setAnnouncementPinned,
  showAnnouncementBanner,
  unscheduleAnnouncement,
  type SavedAnnouncement,
} from "./mutations";
import { revalidateAnnouncements, revalidateReading } from "./revalidate";
import { savedMessage } from "./service";
import { announcementInputSchema, type AnnouncementInput } from "./validation";

/** Per person: [limit, window seconds]. */
const LIMITS = {
  save: [60, 10 * 60],
  publish: [20, 60 * 60],
  manage: [60, 10 * 60],
  read: [240, 10 * 60],
  confirm: [60, 10 * 60],
} as const satisfies Record<string, readonly [number, number]>;

/** requireUser → rate limit → task; expected failures become `fail(…)`, on their field when there is one. */
async function perform<T>(scope: keyof typeof LIMITS, task: (actor: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const actor = await requireUser();
  try {
    const [limit, windowSec] = LIMITS[scope];
    const rate = await rateLimit(`announcements:${scope}:${actor.id}`, { limit, windowSec });
    if (!rate.ok) return fail(`You're going fast. Please try again in ${rate.retryAfterSec}s.`);
    return await task(actor);
  } catch (error) {
    if (error instanceof FieldError && error.field) return fail(error.message, { [error.field]: [error.message] });
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

/** Staff actions also stop here for anyone who isn't staff; the services check again with a reloaded account. */
function performStaff<T>(scope: keyof typeof LIMITS, task: (actor: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  return perform(scope, async (actor) => (can(actor, "announcements.publish") ? task(actor) : fail(STAFF_ONLY)));
}

// ---------------------------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------------------------

export type SaveResult = { id: string; version: number; phase: AnnouncementPhase; created: boolean };
/** Nothing is saved yet: this many people confirmed the old text during the edit, so the editor has to ask first. */
export type SaveAnswer = SaveResult | { confirmedMeanwhile: number };

/** Save draft, Schedule, Publish now, or Save changes, depending on `input.intent`. */
export async function saveAnnouncementAction(input: AnnouncementInput): Promise<ActionResult<SaveAnswer>> {
  const parsed = parseForm(announcementInputSchema, input);
  if (!parsed.success) return parsed.result;
  const goesOut = parsed.data.intent === "publish" || parsed.data.intent === "schedule";
  return performStaff<SaveAnswer>(goesOut ? "publish" : "save", async (actor) => {
    let saved: SavedAnnouncement;
    try {
      saved = await saveAnnouncement(actor, parsed.data);
    } catch (error) {
      if (error instanceof ConfirmedMeanwhile) return ok({ confirmedMeanwhile: error.confirmed });
      throw error;
    }
    revalidateAnnouncements(saved);
    const data = { id: saved.id, version: saved.version, phase: saved.phase, created: saved.created };
    return ok(data, savedMessage(saved, parsed.data.intent === "publish", new Date()));
  });
}

export async function publishAnnouncementAction(input: { id: string; version: number }): Promise<ActionResult<SaveResult>> {
  return performStaff("publish", async (actor) => {
    const saved = await publishAnnouncement(actor, input);
    revalidateAnnouncements(saved);
    return ok({ id: saved.id, version: saved.version, phase: saved.phase, created: false }, savedMessage(saved, true, new Date()));
  });
}

export async function unscheduleAnnouncementAction(id: string): Promise<ActionResult> {
  return performStaff("manage", async (actor) => {
    revalidateAnnouncements(await unscheduleAnnouncement(actor, { id }));
    return ok(undefined, "Off the schedule. It's a draft again.");
  });
}

export async function archiveAnnouncementAction(id: string): Promise<ActionResult> {
  return performStaff("manage", async (actor) => {
    const change = await archiveAnnouncement(actor, { id });
    revalidateAnnouncements(change);
    return ok(undefined, change.bannerChanged ? "Taken down, and the site banner with it." : "Taken down. You can restore it from Archived.");
  });
}

export async function restoreAnnouncementAction(id: string): Promise<ActionResult<{ phase: "live" | "draft" }>> {
  return performStaff("manage", async (actor) => {
    const change = await restoreAnnouncement(actor, { id });
    revalidateAnnouncements(change);
    return ok({ phase: change.phase }, change.phase === "live" ? "Restored. It's live again." : "Restored as a draft.");
  });
}

/** The page the person is on belongs to the deleted post, so the client moves on to the list instead of refreshing it. */
export async function deleteAnnouncementAction(id: string): Promise<ActionResult> {
  return performStaff("manage", async (actor) => {
    await deleteAnnouncement(actor, { id });
    return ok(undefined, "Announcement deleted.");
  });
}

export async function pinAnnouncementAction(id: string, pinned: boolean): Promise<ActionResult> {
  return performStaff("manage", async (actor) => {
    revalidateAnnouncements(await setAnnouncementPinned(actor, { id, pinned }));
    return ok(undefined, pinned ? "Pinned to the top of the notice board." : "Unpinned.");
  });
}

export async function showBannerAction(id: string): Promise<ActionResult> {
  return performStaff("manage", async (actor) => {
    revalidateAnnouncements(await showAnnouncementBanner(actor, { id }));
    return ok(undefined, "It's the site banner now. Members see it at the top of every page.");
  });
}

export async function removeBannerAction(id: string): Promise<ActionResult> {
  return performStaff("manage", async (actor) => {
    const change = await removeAnnouncementBanner(actor, { id });
    revalidateAnnouncements(change);
    return ok(undefined, change.bannerChanged ? "The banner is down." : "The banner had already changed.");
  });
}

// ---------------------------------------------------------------------------------------------
// Readers
// ---------------------------------------------------------------------------------------------

/** Called once when a member opens an announcement (see `MarkRead`). */
export async function markAnnouncementReadAction(id: string): Promise<ActionResult> {
  return perform("read", async (actor) => {
    const { slug, changed } = await markAnnouncementRead(actor, { id });
    if (changed) revalidateReading(slug);
    return ok(undefined);
  });
}

export async function markAllAnnouncementsReadAction(): Promise<ActionResult<{ marked: number }>> {
  return perform("read", async (actor) => {
    const { marked } = await markAllAnnouncementsRead(actor);
    revalidateReading();
    return ok({ marked }, marked > 0 ? `${plural(marked, "announcement")} marked as read.` : "You're all caught up.");
  });
}

/** "I've read this", for the text that was on screen (see `textMark`). If that is out of date, the page shows the new text. */
export async function acknowledgeAnnouncementAction(id: string, seen: string): Promise<ActionResult<{ acknowledgedAt: string }>> {
  return perform("confirm", async (actor) => {
    const { slug, acknowledgedAt } = await acknowledgeAnnouncement(actor, { id, seen });
    revalidateReading(slug);
    if (!acknowledgedAt) return fail("This announcement changed while you had it open. Please read it again, then confirm.");
    return ok({ acknowledgedAt: acknowledgedAt.toISOString() }, "Thanks for confirming.");
  });
}
