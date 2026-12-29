import { inArray } from "drizzle-orm";
import { CLUB, listMeetingDates } from "@/config/club";
import { addDays } from "@/lib/dates";
import type { SeedContext } from "@/lib/seed/types";
import { clubDateTime, clubDayKey, formatClub, nextMeetingFrom } from "@/lib/time";
import { announcementsPosts as posts } from "./schema";

/**
 * Idempotent seed (no Server Actions or request APIs). Production: nothing, because announcements are official
 * statements that only the club can write. Development with demo accounts: one pinned members' post that asks for
 * a confirmation, one public post and one scheduled post. All facts come from `CLUB`.
 */

type SeedPost = typeof posts.$inferInsert & { slug: string };

const DAY = 24 * 60 * 60 * 1000;

export function demoAnnouncements(ids: { adminId: string; leaderId: string }, now: Date): SeedPost[] {
  const { schedule } = CLUB;
  const day = (key: string) => formatClub(clubDateTime(key, "12:00"), "MMMM d");
  const first = day(schedule.firstDate);
  const next = nextMeetingFrom(listMeetingDates(), now);
  const eve = next ? clubDateTime(addDays(next.date, -1), "16:00") : null;
  const reminderAt = eve && eve > now ? eve : clubDateTime(addDays(clubDayKey(now), 7), "08:00");
  // Already "sent": demo posts shouldn't put new notices in anyone's bell.
  const live = (daysAgo: number) => {
    const at = new Date(now.getTime() - daysAgo * DAY);
    return { status: "published" as const, publishAt: at, notifiedAt: at, createdAt: at, updatedAt: at };
  };

  return [
    {
      ...live(1),
      slug: "how-our-meetings-work",
      title: "How our meetings work: please read and confirm",
      summary: "When we meet, how check-in works, and how we treat each other. Everyone confirms this once.",
      body: `Civic Voices meets on **${schedule.weekdayLabel} from ${schedule.timeLabel}** at ${schedule.location}, from ${first} to ${day(schedule.lastDate)}.

## Before you come

- RSVP on the [meetings page](/meetings) so the leaders know how many people to plan for.
- Look at the agenda. It's posted there before each meeting.

## When you arrive

Check in with the code on the screen. If you don't have a device, a club leader can mark you present.

## How we treat each other

- Critique ideas, not people.
- Keep personal details private, yours and everyone else's.
- If something doesn't feel right, tell ${CLUB.advisor.name} or a student leader.

The full list is in the [community guidelines](/guidelines).`,
      category: "reminder",
      audience: "members",
      pinned: true,
      needsAck: true,
      linkUrl: "/guidelines",
      linkLabel: "Read the guidelines",
      authorId: ids.leaderId,
      editedBy: ids.leaderId,
    },
    {
      ...live(3),
      slug: "spring-meetings-start",
      title: `Spring meetings start ${first}`,
      summary: `Join us on ${schedule.weekdayLabel}, ${schedule.timeLabel}, at ${schedule.location}.`,
      body: `Our spring term runs from **${first} to ${day(schedule.lastDate)}**. We meet on ${schedule.weekdayLabel} from ${schedule.timeLabel} at ${schedule.location}.

## Who can join

Civic Voices is a student club for ${CLUB.grades.label.toLowerCase()}. Members practice speaking, thinking critically, and getting involved in the Bellevue community. No experience is needed.

## How to join

Ask ${CLUB.advisor.name}, our advisor, for an invite code, then follow the steps on the [Join page](/join). Families can find answers to common questions in the [FAQ](/faq).`,
      category: "news",
      audience: "public",
      linkUrl: "/schedule",
      linkLabel: "See every meeting date",
      authorId: ids.adminId,
      editedBy: ids.adminId,
    },
    {
      slug: "reminder-we-meet-tomorrow",
      title: "Reminder: we meet tomorrow",
      summary: `${schedule.timeLabel} at ${schedule.location}. Please RSVP today.`,
      body: `Our next meeting is tomorrow, ${schedule.timeLabel}, at ${schedule.location}.

Please RSVP on the meetings page, even if the answer is no. It helps the leaders plan activities and seats.`,
      category: "reminder",
      audience: "members",
      status: "published",
      publishAt: reminderAt,
      expiresAt: new Date(reminderAt.getTime() + 2 * DAY),
      linkUrl: "/meetings",
      linkLabel: "RSVP for the meeting",
      authorId: ids.leaderId,
      editedBy: ids.leaderId,
    },
  ];
}

export async function seed({ db, env, adminId, demo, log }: SeedContext): Promise<void> {
  if (env !== "development" || !demo.leaderId) {
    log("No announcements to add: leaders and the advisor write them.");
    return;
  }
  const wanted = demoAnnouncements({ adminId, leaderId: demo.leaderId }, new Date());
  const existing = await db.select({ slug: posts.slug }).from(posts).where(inArray(posts.slug, wanted.map((post) => post.slug)));
  const have = new Set(existing.map((row) => row.slug));
  const missing = wanted.filter((post) => !have.has(post.slug));
  if (missing.length === 0) return;
  await db.insert(posts).values(missing).onConflictDoNothing({ target: posts.slug });
  log(`Demo: added ${missing.length} announcement(s).`);
}
