import { and, asc, eq, gt } from "drizzle-orm";
import { CLUB, listMeetingDates } from "@/config/club";
import type { SeedContext } from "@/lib/seed/types";
import { clubDateTime } from "@/lib/time";
import { notifyMany } from "@/lib/notifications";
import { DEFAULT_MEETING_TITLE, SCHEDULE_CANCEL_REASON } from "./constants";
import { loadMeetingPlan, type MeetingPlan } from "./content";
import { rsvpRecipients } from "./recipients";
import { meetingsMeetings, meetingsRsvps } from "./schema";
import { formatMeetingDate } from "./service";

/** The club schedule the seed follows (defaults to `CLUB.schedule` and the term plan; tests pass their own). */
export type SeedSchedule = {
  dates: readonly string[];
  startTime: string;
  endTime: string;
  location: string;
  plan?: (date: string) => MeetingPlan;
};

/** Idempotent meetings seed (all environments): see `seedMeetings`. */
export async function seed(ctx: SeedContext): Promise<void> {
  await seedMeetings(ctx);
}

/**
 * 1. Every `listMeetingDates()` date exists as a regular meeting at the club's time and place, with the title and agenda
 *    of the term plan (inserted by date, so re-runs and staff edits are never overwritten).
 * 2. Future regular meetings that staff never touched (`edited_at` is null) follow the schedule and the plan: new
 *    times, location, title and agenda are copied, dates removed from the schedule are cancelled with a schedule reason
 *    (people who wanted to come get a notification, once), and re-added dates are restored. Past and special meetings are
 *    left alone, and so are staff-edited ones, except that a title nobody chose becomes the planned one.
 * 3. Development only: a "going" RSVP from member_demo for the next meeting (no rewards).
 */
export async function seedMeetings(
  { db, env, adminId, demo, log }: SeedContext,
  opts: { schedule?: SeedSchedule; now?: Date } = {},
): Promise<void> {
  const schedule: SeedSchedule = opts.schedule ?? {
    dates: listMeetingDates(),
    startTime: CLUB.schedule.startTime,
    endTime: CLUB.schedule.endTime,
    location: CLUB.schedule.location,
  };
  const planFor = schedule.plan ?? loadMeetingPlan;
  const now = opts.now ?? new Date();
  const times = (date: string) => ({
    startsAt: clubDateTime(date, schedule.startTime),
    endsAt: clubDateTime(date, schedule.endTime),
  });

  const added = schedule.dates.length
    ? await db
        .insert(meetingsMeetings)
        .values(
          schedule.dates.map((date) => ({
            date,
            kind: "regular" as const,
            status: "scheduled" as const,
            location: schedule.location,
            createdBy: adminId,
            ...planFor(date),
            ...times(date),
          })),
        )
        .onConflictDoNothing({ target: meetingsMeetings.date })
        .returning({ id: meetingsMeetings.id })
    : [];

  const scheduled = new Set(schedule.dates);
  const upcoming = await db
    .select()
    .from(meetingsMeetings)
    .where(and(eq(meetingsMeetings.kind, "regular"), gt(meetingsMeetings.startsAt, now)));
  let synced = 0;
  let cancelled = 0;
  let restored = 0;
  let edited = 0;
  for (const meeting of upcoming) {
    if (meeting.editedAt) {
      edited++;
      if (!scheduled.has(meeting.date)) {
        if (meeting.status === "scheduled") log(`Check ${meeting.date}: it isn't in the schedule, but staff edited it, so it still takes place.`);
        continue;
      }
      const { title } = planFor(meeting.date);
      if (meeting.title === DEFAULT_MEETING_TITLE && title !== meeting.title) {
        await db.update(meetingsMeetings).set({ title }).where(eq(meetingsMeetings.id, meeting.id));
        synced++;
      }
      continue;
    }
    if (!scheduled.has(meeting.date)) {
      if (meeting.status === "scheduled") {
        await db.transaction(async (tx) => {
          await tx
            .update(meetingsMeetings)
            .set({ status: "cancelled", cancelReason: SCHEDULE_CANCEL_REASON })
            .where(eq(meetingsMeetings.id, meeting.id));
          await notifyMany(
            await rsvpRecipients(tx, meeting.id),
            {
              type: "meeting_cancelled",
              title: `No meeting on ${formatMeetingDate(meeting.startsAt, "short")}`,
              body: SCHEDULE_CANCEL_REASON,
              href: `/meetings/${meeting.date}`,
              emoji: "calendar",
            },
            { db: tx },
          );
        });
        cancelled++;
      }
      continue;
    }
    const target = { ...times(meeting.date), location: schedule.location, ...planFor(meeting.date) };
    const patch: Partial<typeof meetingsMeetings.$inferInsert> = {};
    if (meeting.status === "cancelled" && meeting.cancelReason === SCHEDULE_CANCEL_REASON) {
      Object.assign(patch, { status: "scheduled", cancelReason: null });
      restored++;
    }
    if (
      meeting.startsAt.getTime() !== target.startsAt.getTime() ||
      meeting.endsAt.getTime() !== target.endsAt.getTime() ||
      meeting.location !== target.location ||
      meeting.title !== target.title ||
      meeting.agenda !== target.agenda
    ) {
      Object.assign(patch, target);
      synced++;
    }
    if (Object.keys(patch).length > 0) await db.update(meetingsMeetings).set(patch).where(eq(meetingsMeetings.id, meeting.id));
  }

  let demoNote = "";
  if (env === "development") {
    const [next] = await db
      .select()
      .from(meetingsMeetings)
      .where(and(eq(meetingsMeetings.status, "scheduled"), gt(meetingsMeetings.endsAt, now)))
      .orderBy(asc(meetingsMeetings.startsAt))
      .limit(1);
    if (next && demo.memberId) {
      const rsvp = await db
        .insert(meetingsRsvps)
        .values({ meetingId: next.id, userId: demo.memberId, response: "going" })
        .onConflictDoNothing({ target: [meetingsRsvps.meetingId, meetingsRsvps.userId] })
        .returning({ id: meetingsRsvps.id });
      if (rsvp.length) demoNote = ` member_demo RSVP'd going to ${next.date}.`;
    }
  }

  const changes = [
    synced && `${synced} synced with the schedule`,
    cancelled && `${cancelled} cancelled (no longer scheduled)`,
    restored && `${restored} restored`,
    edited && `${edited} edited by staff`,
  ].filter(Boolean);
  log(
    `${schedule.dates.length} scheduled dates checked; ${added.length} added${changes.length ? `; ${changes.join(", ")}` : ""}. Staff edits preserved.${demoNote}`,
  );
}
