import { and, eq } from "drizzle-orm";
import { addDays, weekdayOf } from "@/lib/dates";
import type { SeedContext } from "@/lib/seed/types";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { eventsAttendance, eventsEvents, eventsIdeas, eventsIdeaVotes, eventsRegistrations, eventsRoles, eventsRoleSignups } from "./schema";

const WORKSHOP_SLUG = "demo-two-minute-stories";
const TRIVIA_SLUG = "demo-civic-trivia-afternoon";
const IDEA_TITLE = "Debate night with our parents";

const WORKSHOP_TEXT = `**What we'll do**

- Warm up with a quick partner story.
- Learn a simple shape for a short story: a moment, a problem, a change.
- Draft your own, practice it in a small group, and tell it to everyone if you like.

**Bring** a notebook and a pen. You don't need any experience, and passing is always okay.`;

const TRIVIA_TEXT = `Teams of four, five rounds, and questions about how cities, courts, and Congress work. No studying needed.`;

const TRIVIA_RECAP = `Thank you to everyone who came!

- **Closest round:** local government. The question that stumped most teams: how many members does the Bellevue City Council have? (Seven.)
- **What we learned:** a team that talks quietly for ten seconds before answering does better than one that shouts first.

We'd like to do this again in spring. If you have a topic for a round, add it to the ideas page.`;

const SATURDAY = 6;

/** The first Saturday on or after `key`. */
function saturdayFrom(key: string): string {
  return addDays(key, (SATURDAY - weekdayOf(key) + 7) % 7);
}

function workshopTimes(now: Date) {
  const day = saturdayFrom(addDays(clubDayKey(now), 9));
  return {
    startsAt: clubDateTime(day, "10:00"),
    endsAt: clubDateTime(day, "12:00"),
    registrationClosesAt: clubDateTime(addDays(day, -2), "20:00"),
  };
}

/**
 * Production gets nothing: real events are added by the club. Development gets one upcoming public workshop
 * with 12 spots and two helper roles, one past event with a recap, and one idea, all by the demo accounts and
 * without rewards. Safe to run again: rows are found by slug or title, and the workshop only moves to a new
 * date when it is over and no organizer has edited it.
 */
export async function seed(ctx: SeedContext): Promise<void> {
  await seedEvents(ctx);
}

export async function seedEvents({ db, env, adminId, demo, log }: SeedContext, now: Date = new Date()): Promise<void> {
  if (env !== "development") {
    log("Nothing to add: events are created by the club.");
    return;
  }
  const { memberId, leaderId, alumniId } = demo;

  const [workshop] = await db
    .insert(eventsEvents)
    .values({
      slug: WORKSHOP_SLUG,
      title: "Two-Minute Stories: a storytelling workshop",
      summary: "Turn a small moment from your week into a story people want to hear, and practice telling it.",
      description: WORKSHOP_TEXT,
      kind: "workshop",
      emoji: "speech-balloon",
      tone: "coral",
      audience: "public",
      status: "published",
      ...workshopTimes(now),
      location: "School library",
      locationPublic: false,
      capacity: 12,
      waitlist: true,
      familyNote: "Doors open ten minutes before the start. Please plan a ride home for noon.",
      publishedAt: now,
      createdBy: adminId,
    })
    .onConflictDoNothing({ target: eventsEvents.slug })
    .returning({ id: eventsEvents.id });
  if (workshop) {
    const [welcome] = await db
      .insert(eventsRoles)
      .values([
        { eventId: workshop.id, title: "Welcome desk", description: "Greet people at the door and help them find a seat.", slots: 2, createdAt: now },
        {
          eventId: workshop.id,
          title: "Set-up crew",
          description: "Come 20 minutes early to arrange tables and chairs.",
          slots: 3,
          createdAt: new Date(now.getTime() + 1),
        },
      ])
      .returning({ id: eventsRoles.id });
    const guests = [leaderId, alumniId].filter((id): id is string => !!id);
    if (guests.length > 0) {
      await db.insert(eventsRegistrations).values(guests.map((userId, index) => ({
        eventId: workshop.id,
        userId,
        status: "registered" as const,
        createdAt: new Date(now.getTime() + index),
      })));
    }
    if (leaderId) await db.insert(eventsRoleSignups).values({ roleId: welcome.id, userId: leaderId });
  } else {
    const [existing] = await db.select().from(eventsEvents).where(eq(eventsEvents.slug, WORKSHOP_SLUG)).limit(1);
    if (existing && !existing.editedBy && existing.status === "published" && existing.endsAt <= now) {
      await db.update(eventsEvents).set(workshopTimes(now)).where(eq(eventsEvents.id, existing.id));
      log("Demo workshop moved to its next date.");
    }
  }

  const triviaDay = saturdayFrom(addDays(clubDayKey(now), -21));
  const [trivia] = await db
    .insert(eventsEvents)
    .values({
      slug: TRIVIA_SLUG,
      title: "Civic Trivia Afternoon",
      summary: "A friendly team quiz about how our city, state, and country work.",
      description: TRIVIA_TEXT,
      kind: "social",
      emoji: "puzzle-piece",
      tone: "sky",
      audience: "members",
      status: "published",
      startsAt: clubDateTime(triviaDay, "14:00"),
      endsAt: clubDateTime(triviaDay, "15:30"),
      location: "School commons",
      recap: TRIVIA_RECAP,
      publishedAt: clubDateTime(addDays(triviaDay, -14), "17:00"),
      createdBy: adminId,
    })
    .onConflictDoNothing({ target: eventsEvents.slug })
    .returning({ id: eventsEvents.id });
  if (trivia) {
    const people = [memberId, leaderId].filter((id): id is string => !!id);
    if (people.length > 0) {
      const signedUpAt = clubDateTime(addDays(triviaDay, -7), "18:00");
      await db.insert(eventsRegistrations).values(people.map((userId, index) => ({
        eventId: trivia.id,
        userId,
        status: "registered" as const,
        createdAt: new Date(signedUpAt.getTime() + index),
      })));
      await db.insert(eventsAttendance).values(people.map((userId) => ({
        eventId: trivia.id,
        userId,
        method: "staff" as const,
        markedBy: adminId,
        checkedInAt: clubDateTime(triviaDay, "14:05"),
      })));
    }
  }

  let ideaAdded = false;
  if (memberId) {
    const [idea] = await db
      .select({ id: eventsIdeas.id })
      .from(eventsIdeas)
      .where(and(eq(eventsIdeas.authorId, memberId), eq(eventsIdeas.title, IDEA_TITLE)))
      .limit(1);
    if (!idea) {
      const [added] = await db
        .insert(eventsIdeas)
        .values({
          authorId: memberId,
          title: IDEA_TITLE,
          details: "Two short debates about something at school, with parents as the judges. Anyone who wants to can speak for one minute.",
          status: "published",
        })
        .returning({ id: eventsIdeas.id });
      const voters = [leaderId, alumniId].filter((id): id is string => !!id);
      if (voters.length > 0) await db.insert(eventsIdeaVotes).values(voters.map((userId) => ({ ideaId: added.id, userId })));
      ideaAdded = true;
    }
  }

  const added = [workshop && "a workshop", trivia && "a past event", ideaAdded && "an idea"].filter(Boolean);
  log(added.length > 0 ? `Demo data added: ${added.join(", ")}.` : "Demo data already there.");
}
