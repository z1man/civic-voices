import "server-only";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import type { BadgeId } from "@/lib/badges/catalog";
import { award, REWARDS } from "@/lib/economy";
import { checkText, type TextFlag } from "@/lib/moderation";
import { notify, notifyRoles } from "@/lib/notifications";
import { rewardText } from "@/lib/reward-text";
import { clubDayKey } from "@/lib/time";
import { requireApprover, requireVolunteer } from "./access";
import { HOUR_BADGES, VOLUNTEER_LIMITS, type LogStatus } from "./constants";
import { volunteerLogs, volunteerOpportunities } from "./schema";
import { ageSummary, formatDay, formatHours, hoursLabel, rewardForHours, roundHours, servedOnError, slugify } from "./service";
import {
  logIdSchema, logInputSchema, opportunityInputSchema, reviewInputSchema, setActiveSchema, type ParsedLogInput,
} from "./validation";

type Clock = { now?: Date };

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

const missingLog = () => new UserFacingError("That entry isn't available anymore.");
const missingListing = () => new UserFacingError("That opportunity isn't available anymore.");

/** Serialize one member's log writes so the per-day hour cap can't be raced. */
async function lockMemberLogs(tx: Database, userId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`volunteer_logs:${userId}`}))`);
}

/** Resolve the organization: a listing (must still be listed) or the typed name. */
async function resolveOrganization(tx: Database, data: ParsedLogInput, keepListingId?: string | null) {
  if (!data.opportunityId) return { opportunityId: null, organization: data.organization };
  const [listing] = await tx
    .select({ id: volunteerOpportunities.id, org: volunteerOpportunities.org, active: volunteerOpportunities.active })
    .from(volunteerOpportunities)
    .where(eq(volunteerOpportunities.id, data.opportunityId))
    .limit(1);
  if (!listing || (!listing.active && listing.id !== keepListingId)) {
    throw new UserFacingError("That opportunity isn't listed anymore. Pick “Somewhere else” and type the organization instead.");
  }
  return { opportunityId: listing.id, organization: listing.org };
}

/** Date rules, the per-day cap and duplicate detection for a new or edited entry. */
async function checkLogRules(tx: Database, userId: string, data: ParsedLogInput, organization: string, now: Date, excludeId?: string) {
  const dateError = servedOnError(data.servedOn, clubDayKey(now));
  if (dateError) throw new UserFacingError(dateError);
  const sameDay = await tx
    .select({ id: volunteerLogs.id, organization: volunteerLogs.organization, activity: volunteerLogs.activity, hours: volunteerLogs.hours })
    .from(volunteerLogs)
    .where(and(
      eq(volunteerLogs.userId, userId),
      eq(volunteerLogs.servedOn, data.servedOn),
      inArray(volunteerLogs.status, ["pending", "approved"]),
      excludeId ? ne(volunteerLogs.id, excludeId) : undefined,
    ));
  const duplicate = sameDay.find((row) =>
    row.organization.toLowerCase() === organization.toLowerCase()
    && row.activity.toLowerCase() === data.activity.toLowerCase()
    && Number(row.hours) === data.hours);
  if (duplicate) throw new UserFacingError("You already logged this. Check your entries below.");
  const already = roundHours(sameDay.reduce((sum, row) => sum + Number(row.hours), 0));
  if (already + data.hours > VOLUNTEER_LIMITS.maxHoursPerDay) {
    const day = formatDay(data.servedOn, "MMM d");
    const left = roundHours(VOLUNTEER_LIMITS.maxHoursPerDay - already);
    throw new UserFacingError(left > 0
      ? `You already logged ${hoursLabel(already)} on ${day}. You can add up to ${hoursLabel(left)} more for that day.`
      : `You already logged ${hoursLabel(already)} on ${day}, the most one day can hold.`);
  }
}

function logFlags(data: ParsedLogInput, organization: string): TextFlag[] {
  return checkText([organization, data.activity, data.reflection].filter(Boolean).join("\n")).flags;
}

// ---------------------------------------------------------------------------------------------
// Members: log, edit and delete their own pending entries
// ---------------------------------------------------------------------------------------------

export async function createLog(viewer: Pick<SessionUser, "id">, input: unknown, clock: Clock = {}): Promise<{ id: string }> {
  const data = validated(logInputSchema, input);
  const now = clock.now ?? new Date();
  return db.transaction(async (tx) => {
    const member = await requireVolunteer(viewer, tx);
    await lockMemberLogs(tx, member.id);
    const { opportunityId, organization } = await resolveOrganization(tx, data);
    await checkLogRules(tx, member.id, data, organization, now);
    const [log] = await tx
      .insert(volunteerLogs)
      .values({
        userId: member.id,
        opportunityId,
        organization,
        activity: data.activity,
        servedOn: data.servedOn,
        hours: data.hours,
        reflection: data.reflection,
        flags: logFlags(data, organization),
      })
      .returning({ id: volunteerLogs.id });
    await notifyRoles(rolesWith("volunteer.approve"), {
      type: "volunteer_new",
      title: "New service hours to review",
      body: `${member.displayName} logged ${hoursLabel(data.hours)} · ${organization}`,
      href: "/admin/volunteer",
      emoji: "handshake",
    }, { db: tx, exceptUserId: member.id });
    return log;
  });
}

/** Edit an entry that is still waiting for review. */
export async function updateLog(viewer: Pick<SessionUser, "id">, input: unknown, clock: Clock = {}): Promise<{ id: string }> {
  const id = validated(logIdSchema, (input as { id?: unknown } | null)?.id);
  const data = validated(logInputSchema, input);
  const now = clock.now ?? new Date();
  return db.transaction(async (tx) => {
    const member = await requireVolunteer(viewer, tx);
    await lockMemberLogs(tx, member.id);
    const [existing] = await tx.select().from(volunteerLogs).where(eq(volunteerLogs.id, id)).for("update");
    if (!existing || existing.userId !== member.id) throw missingLog();
    if (existing.status !== "pending") throw new UserFacingError("This entry was already reviewed, so it can't be changed.");
    const { opportunityId, organization } = await resolveOrganization(tx, data, existing.opportunityId);
    await checkLogRules(tx, member.id, data, organization, now, existing.id);
    await tx
      .update(volunteerLogs)
      .set({
        opportunityId,
        organization,
        activity: data.activity,
        servedOn: data.servedOn,
        hours: data.hours,
        reflection: data.reflection,
        flags: logFlags(data, organization),
        updatedAt: now,
      })
      .where(eq(volunteerLogs.id, existing.id));
    return { id: existing.id };
  });
}

/** Delete an entry that is still waiting for review. */
export async function deleteLog(viewer: Pick<SessionUser, "id">, input: unknown): Promise<void> {
  const id = validated(logIdSchema, input);
  await db.transaction(async (tx) => {
    const member = await requireVolunteer(viewer, tx);
    const [existing] = await tx.select({ userId: volunteerLogs.userId, status: volunteerLogs.status }).from(volunteerLogs).where(eq(volunteerLogs.id, id)).for("update");
    if (!existing || existing.userId !== member.id) throw missingLog();
    if (existing.status !== "pending") throw new UserFacingError("This entry was already reviewed, so it stays on your record.");
    await tx.delete(volunteerLogs).where(eq(volunteerLogs.id, id));
  });
}

// ---------------------------------------------------------------------------------------------
// Advisor review (`volunteer.approve`)
// ---------------------------------------------------------------------------------------------

export type ReviewResult = { id: string; status: LogStatus; hours: number; reward: { xp: number; coins: number }; badges: BadgeId[] };

/** The member edited the entry (or another admin decided) after the advisor's page loaded. */
export const LOG_CHANGED = "This entry changed since you opened the page. Reload to see the latest details before you decide.";

/**
 * Approve or don't approve an entry (also changes an earlier decision). Approval grants
 * `volunteer_hours` × hours once per entry (never taken back) and the hours badges; the member is
 * notified either way and the decision is audited. Nobody reviews their own hours.
 */
export async function reviewLog(viewer: Pick<SessionUser, "id">, input: unknown, clock: Clock = {}): Promise<ReviewResult> {
  const data = validated(reviewInputSchema, input);
  const now = clock.now ?? new Date();
  const to: LogStatus = data.decision === "approve" ? "approved" : "rejected";
  return db.transaction(async (tx) => {
    const staff = await requireApprover(viewer, tx);
    const [log] = await tx.select().from(volunteerLogs).where(eq(volunteerLogs.id, data.id)).for("update");
    if (!log) throw missingLog();
    if (log.userId === staff.id) throw new UserFacingError("Another admin needs to review your own hours.");
    if (log.status === to) throw new UserFacingError(to === "approved" ? "These hours are already approved." : "These hours are already marked not approved.");
    if (data.version && log.updatedAt.getTime() !== new Date(data.version).getTime()) throw new UserFacingError(LOG_CHANGED);
    const hours = Number(log.hours);
    const [member] = await tx.select({ username: user.username }).from(user).where(eq(user.id, log.userId)).limit(1);

    await tx
      .update(volunteerLogs)
      .set({ status: to, reviewNote: data.note || null, reviewedBy: staff.id, reviewedAt: now, updatedAt: now })
      .where(eq(volunteerLogs.id, log.id));

    let reward = { xp: 0, coins: 0 };
    const badges: BadgeId[] = [];
    const where = `${log.organization}, ${formatDay(log.servedOn, "MMM d")}`;
    if (to === "approved") {
      const granted = await award(log.userId, rewardForHours(hours, REWARDS.volunteer_hours), "volunteer_hours", {
        refType: "volunteer_log",
        refId: log.id,
        once: true,
        db: tx,
        now,
      });
      reward = { xp: granted.xp, coins: granted.coins };
      if (reward.xp > 0 || reward.coins > 0) {
        await tx.update(volunteerLogs).set({ rewardedAt: now }).where(and(eq(volunteerLogs.id, log.id), isNull(volunteerLogs.rewardedAt)));
      }
      const [total] = await tx
        .select({ hours: sql<string>`coalesce(sum(${volunteerLogs.hours}), 0)` })
        .from(volunteerLogs)
        .where(and(eq(volunteerLogs.userId, log.userId), eq(volunteerLogs.status, "approved")));
      const approvedHours = Number(total?.hours ?? 0);
      for (const badge of HOUR_BADGES) {
        if (approvedHours >= badge.hours && (await awardBadge(log.userId, badge.badgeId, { db: tx }))) badges.push(badge.badgeId);
      }
      const earned = rewardText(reward) ? ` ${rewardText(reward)}.` : "";
      await notify(log.userId, {
        type: "volunteer_approved",
        title: `${hoursLabel(hours)} of service approved!`,
        body: `${where}.${earned} Thank you for helping out!${data.note ? ` Note: ${data.note}` : ""}`,
        href: `/volunteer/hours?log=${log.id}`,
        emoji: "handshake",
      }, { db: tx });
    } else {
      await notify(log.userId, {
        type: "volunteer_rejected",
        title: log.status === "approved" ? "A change to your approved service hours" : "Your service hours need another look",
        body: `${where} (${formatHours(hours)} h). Note from the advisor: ${data.note}`,
        href: `/volunteer/hours?log=${log.id}`,
        emoji: "memo",
      }, { db: tx });
    }

    await audit(staff.id, to === "approved" ? "volunteer.log_approved" : "volunteer.log_rejected", {
      targetType: "volunteer_log",
      targetId: log.id,
      meta: {
        userId: log.userId,
        ...(member ? { username: member.username } : {}),
        hours,
        organization: log.organization,
        servedOn: log.servedOn,
        from: log.status,
        ...(data.note ? { note: data.note } : {}),
        ...(to === "approved" ? { xp: reward.xp, coins: reward.coins } : {}),
      },
    }, { db: tx });
    return { id: log.id, status: to, hours, reward, badges };
  });
}

// ---------------------------------------------------------------------------------------------
// Listings (`volunteer.approve`)
// ---------------------------------------------------------------------------------------------

const BLOCKED_LISTING_FLAGS: readonly TextFlag[] = ["profanity", "email", "phone", "social"];

function assertCleanListing(texts: string[]): void {
  const flags = checkText(texts.join("\n")).flags.filter((flag) => BLOCKED_LISTING_FLAGS.includes(flag));
  if (flags.includes("profanity")) throw new UserFacingError("Please remove the inappropriate language.");
  if (flags.length) throw new UserFacingError("Leave out emails, phone numbers and social handles — link to the official page instead.");
}

async function uniqueListingId(tx: Database, base: string): Promise<string> {
  const taken = new Set(
    (await tx.select({ id: volunteerOpportunities.id }).from(volunteerOpportunities).where(sql`${volunteerOpportunities.id} like ${`${base}%`}`))
      .map((row) => row.id),
  );
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base.slice(0, 56)}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, 40)}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Add a staff listing, or edit any listing (edits to content listings survive future seeds). */
export async function saveOpportunity(viewer: Pick<SessionUser, "id">, input: unknown, clock: Clock = {}): Promise<{ id: string; created: boolean }> {
  const data = validated(opportunityInputSchema, input);
  const now = clock.now ?? new Date();
  assertCleanListing([data.org, data.title, data.description, data.ageRequirement, data.location, data.notes]);
  const fields = {
    org: data.org,
    title: data.title,
    description: data.description,
    category: data.category,
    ageRequirement: data.ageRequirement || ageSummary(data) || "Check with organization",
    minAge: data.minAge,
    maxAge: data.maxAge,
    withAdultUnder: data.withAdultUnder,
    location: data.location,
    url: data.url,
    verifiedAt: data.verifiedAt,
    notes: data.notes,
  };
  return db.transaction(async (tx) => {
    const staff = await requireApprover(viewer, tx);
    if (data.id) {
      const [existing] = await tx.select({ id: volunteerOpportunities.id, source: volunteerOpportunities.source }).from(volunteerOpportunities)
        .where(eq(volunteerOpportunities.id, data.id)).for("update");
      if (!existing) throw missingListing();
      await tx
        .update(volunteerOpportunities)
        .set({ ...fields, editedBy: staff.id, editedAt: now, updatedAt: now })
        .where(eq(volunteerOpportunities.id, existing.id));
      await audit(staff.id, "volunteer.opportunity_updated", {
        targetType: "volunteer_opportunity",
        targetId: existing.id,
        meta: { title: data.title, org: data.org, source: existing.source },
      }, { db: tx });
      return { id: existing.id, created: false };
    }
    const id = await uniqueListingId(tx, slugify(`${data.org} ${data.title}`));
    await tx.insert(volunteerOpportunities).values({ id, ...fields, source: "staff", createdBy: staff.id, createdAt: now, updatedAt: now });
    await audit(staff.id, "volunteer.opportunity_created", {
      targetType: "volunteer_opportunity",
      targetId: id,
      meta: { title: data.title, org: data.org },
    }, { db: tx });
    return { id, created: true };
  });
}

/** Archive (hide from members) or restore a listing. Existing logs keep their link. */
export async function setOpportunityActive(viewer: Pick<SessionUser, "id">, input: unknown, clock: Clock = {}): Promise<{ id: string; active: boolean }> {
  const data = validated(setActiveSchema, input);
  const now = clock.now ?? new Date();
  return db.transaction(async (tx) => {
    const staff = await requireApprover(viewer, tx);
    const [existing] = await tx.select({ id: volunteerOpportunities.id, active: volunteerOpportunities.active, title: volunteerOpportunities.title })
      .from(volunteerOpportunities).where(eq(volunteerOpportunities.id, data.id)).for("update");
    if (!existing) throw missingListing();
    if (existing.active === data.active) return { id: existing.id, active: existing.active };
    await tx
      .update(volunteerOpportunities)
      .set({ active: data.active, editedBy: staff.id, editedAt: now, updatedAt: now })
      .where(eq(volunteerOpportunities.id, existing.id));
    await audit(staff.id, data.active ? "volunteer.opportunity_restored" : "volunteer.opportunity_archived", {
      targetType: "volunteer_opportunity",
      targetId: existing.id,
      meta: { title: existing.title },
    }, { db: tx });
    return { id: existing.id, active: data.active };
  });
}
