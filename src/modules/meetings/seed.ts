import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { CLUB, listMeetingDates } from "@/config/club";
import type { SeedContext } from "@/lib/seed/types";
import { clubDateTime } from "@/lib/time";
import { DEFAULT_MEETING_TITLE, SCHEDULE_CANCEL_REASON } from "./constants";
import { meetingsMeetings, meetingsRsvps } from "./schema";

/** The club schedule the seed follows (defaults to `CLUB.schedule`; tests pass their own). */
export type SeedSchedule = { dates: readonly string[]; startTime: string; endTime: string; location: string };

const DEMO_AGENDA = `**Welcome to a new term of Civic Voices!**

1. **Warm-up (10 min):** Introduce yourself with your first name, grade, and one issue you care about.
2. **How the club works (10 min):** RSVPs, check-in codes, and where to find agendas and minutes.
3. **Mini workshop (20 min):** What makes a speech memorable — a strong hook, one clear point, and a call to action.
4. **Table Topics (15 min):** One-minute impromptu answers. Everyone can try, and passing is always okay.
5. **Wrap-up (5 min):** Share one goal for the term and RSVP for next week.`;

/** Idempotent meetings seed (all environments): see `seedMeetings`. */
export async function seed(ctx: SeedContext): Promise<void> {
  await seedMeetings(ctx);
}

/**
 * 1. Every `listMeetingDates()` date exists as a regular "Club meeting" at the club's time and place
 *    (inserted by date, so re-runs and staff edits are never overwritten).
 * 2. Future regular meetings that staff never touched (`edited_at` is null) follow the schedule: new
 *    times/location are copied, dates removed from the schedule are cancelled with a schedule reason, and
 *    re-added dates are restored. Past meetings, special meetings and staff-edited meetings are left alone.
 * 3. Development only: an agenda on the next meeting and a "going" RSVP from member_demo (no rewards).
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
            title: DEFAULT_MEETING_TITLE,
            location: schedule.location,
            createdBy: adminId,
            ...times(date),
          })),
        )
        .onConflictDoNothing({ target: meetingsMeetings.date })
        .returning({ id: meetingsMeetings.id })
    : [];

  const scheduled = new Set(schedule.dates);
  const untouched = await db
    .select()
    .from(meetingsMeetings)
    .where(and(eq(meetingsMeetings.kind, "regular"), isNull(meetingsMeetings.editedAt), gt(meetingsMeetings.startsAt, now)));
  let synced = 0;
  let cancelled = 0;
  let restored = 0;
  for (const meeting of untouched) {
    if (!scheduled.has(meeting.date)) {
      if (meeting.status === "scheduled") {
        await db
          .update(meetingsMeetings)
          .set({ status: "cancelled", cancelReason: SCHEDULE_CANCEL_REASON })
          .where(eq(meetingsMeetings.id, meeting.id));
        cancelled++;
      }
      continue;
    }
    const target = { ...times(meeting.date), location: schedule.location, title: DEFAULT_MEETING_TITLE };
    const patch: Partial<typeof meetingsMeetings.$inferInsert> = {};
    if (meeting.status === "cancelled" && meeting.cancelReason === SCHEDULE_CANCEL_REASON) {
      Object.assign(patch, { status: "scheduled", cancelReason: null });
      restored++;
    }
    if (
      meeting.startsAt.getTime() !== target.startsAt.getTime() ||
      meeting.endsAt.getTime() !== target.endsAt.getTime() ||
      meeting.location !== target.location ||
      meeting.title !== target.title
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
    if (next) {
      if (!next.agenda.trim() && !next.editedAt) {
        await db.update(meetingsMeetings).set({ agenda: DEMO_AGENDA }).where(eq(meetingsMeetings.id, next.id));
        demoNote += ` Demo agenda added to ${next.date}.`;
      }
      if (demo.memberId) {
        const rsvp = await db
          .insert(meetingsRsvps)
          .values({ meetingId: next.id, userId: demo.memberId, response: "going" })
          .onConflictDoNothing({ target: [meetingsRsvps.meetingId, meetingsRsvps.userId] })
          .returning({ id: meetingsRsvps.id });
        if (rsvp.length) demoNote += ` member_demo RSVP'd going to ${next.date}.`;
      }
    }
  }

  const changes = [
    synced && `${synced} synced with the schedule`,
    cancelled && `${cancelled} cancelled (no longer scheduled)`,
    restored && `${restored} restored`,
  ].filter(Boolean);
  log(
    `${schedule.dates.length} scheduled dates checked; ${added.length} added${changes.length ? `; ${changes.join(", ")}` : ""}. Staff edits preserved.${demoNote}`,
  );
}
