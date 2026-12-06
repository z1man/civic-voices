// Volunteer seed (all environments): the verified listings in content/volunteer/opportunities.json,
// upserted by id without overwriting staff changes. Development also gets one pending and one approved
// log for member_demo so every page has something to show.
import "server-only";
import { and, eq, isNull, notInArray, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { award, REWARDS } from "@/lib/economy";
import type { SeedContext } from "@/lib/seed/types";
import { clubDayKey } from "@/lib/time";
import { loadOpportunityContent } from "./content";
import { volunteerLogs, volunteerOpportunities } from "./schema";
import { addDays, rewardForHours } from "./service";
import type { OpportunityContent } from "./validation";

const DEMO_PENDING_ID = "0b8c5f8e-3d2a-4f61-9c1e-6a7b8c9d0e11";
const DEMO_APPROVED_ID = "6e1f2a3b-4c5d-4e7f-8a9b-0c1d2e3f4a52";

const t = volunteerOpportunities;

/** Content columns compared with the proposed row, so unchanged listings aren't rewritten. */
const changed = sql`(${t.org}, ${t.title}, ${t.description}, ${t.category}, ${t.ageRequirement}, ${t.minAge}, ${t.maxAge},
  ${t.withAdultUnder}, ${t.location}, ${t.url}, ${t.verifiedAt}, ${t.notes}, ${t.active})
  is distinct from (excluded.org, excluded.title, excluded.description, excluded.category, excluded.age_requirement,
  excluded.min_age, excluded.max_age, excluded.with_adult_under, excluded.location, excluded.url, excluded.verified_at,
  excluded.notes, excluded.active)`;

/**
 * Upsert the content listings. New ids are added; content listings nobody edited follow the file
 * (including re-verification dates); listings staff edited, archived or restored are left alone.
 * Content listings that left the file are archived, not deleted (members' logs may link to them).
 */
export async function syncOpportunities(
  db: Database,
  listings: readonly OpportunityContent[],
  now: Date = new Date(),
): Promise<{ added: number; updated: number; archived: number }> {
  const existing = new Set((await db.select({ id: t.id }).from(t)).map((row) => row.id));
  let added = 0;
  let updated = 0;
  for (const listing of listings) {
    const fields = {
      org: listing.org,
      title: listing.title,
      description: listing.description,
      category: listing.category,
      ageRequirement: listing.ageRequirement,
      minAge: listing.minAge,
      maxAge: listing.maxAge,
      withAdultUnder: listing.withAdultUnder,
      location: listing.location,
      url: listing.url,
      verifiedAt: listing.verifiedAt,
      notes: listing.notes,
      active: true,
    };
    const rows = await db
      .insert(t)
      .values({ id: listing.id, ...fields, source: "content", createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: t.id,
        set: { ...fields, updatedAt: now },
        setWhere: and(eq(t.source, "content"), isNull(t.editedAt), changed),
      })
      .returning({ id: t.id });
    if (!rows.length) continue;
    if (existing.has(listing.id)) updated++;
    else added++;
  }
  const ids = listings.map((listing) => listing.id);
  const archived = await db
    .update(t)
    .set({ active: false, updatedAt: now })
    .where(and(eq(t.source, "content"), isNull(t.editedAt), eq(t.active, true), ids.length ? notInArray(t.id, ids) : undefined))
    .returning({ id: t.id });
  return { added, updated, archived: archived.length };
}

/** The latest Saturday on or before a day (Stewardship Saturdays happen on Saturdays). */
function saturdayOnOrBefore(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(day, -((weekday + 1) % 7));
}

async function seedDemoLogs(db: Database, memberId: string, adminId: string): Promise<number> {
  const today = clubDayKey();
  const listed = new Map(
    (await db.select({ id: t.id, org: t.org, active: t.active }).from(t)).map((row) => [row.id, row]),
  );
  const pick = (id: string, fallback: string) => {
    const row = listed.get(id);
    return row?.active ? { opportunityId: row.id, organization: row.org } : { opportunityId: null, organization: fallback };
  };
  const now = new Date();
  const inserted = await db
    .insert(volunteerLogs)
    .values([
      {
        id: DEMO_PENDING_ID,
        userId: memberId,
        ...pick("hopelink-food-markets", "Hopelink"),
        activity: "Sorted donated food and restocked market shelves",
        servedOn: addDays(today, -3),
        hours: 2.5,
        reflection: "It was busier than I expected. I learned how the market keeps track of what families need most.",
      },
      {
        id: DEMO_APPROVED_ID,
        userId: memberId,
        ...pick("bellevue-stewardship-saturdays", "City of Bellevue Parks & Community Services"),
        activity: "Planted native shrubs and pulled ivy with the park rangers",
        servedOn: saturdayOnOrBefore(addDays(today, -10)),
        hours: 3,
        reflection: "Muddy but fun! The rangers showed us how ivy chokes the trees.",
        status: "approved",
        reviewNote: "Thank you for caring for our parks!",
        reviewedBy: adminId,
        reviewedAt: now,
      },
    ])
    .onConflictDoNothing({ target: volunteerLogs.id })
    .returning({ id: volunteerLogs.id });
  if (inserted.some((row) => row.id === DEMO_APPROVED_ID)) {
    const granted = await award(memberId, rewardForHours(3, REWARDS.volunteer_hours), "volunteer_hours", {
      refType: "volunteer_log",
      refId: DEMO_APPROVED_ID,
      once: true,
      db,
    });
    if (granted.xp > 0 || granted.coins > 0) {
      await db.update(volunteerLogs).set({ rewardedAt: now }).where(eq(volunteerLogs.id, DEMO_APPROVED_ID));
    }
  }
  return inserted.length;
}

export async function seed({ db, env, adminId, demo, log }: SeedContext): Promise<void> {
  const listings = loadOpportunityContent();
  const result = await syncOpportunities(db, listings);
  log(
    `${listings.length} volunteer listings checked; ${result.added} added, ${result.updated} updated from the file, ${result.archived} archived. Staff edits preserved.`,
  );
  if (env === "development" && demo.memberId) {
    const created = await seedDemoLogs(db, demo.memberId, adminId);
    log(created ? `${created} demo service log${created === 1 ? "" : "s"} for member_demo.` : "Demo service logs already present.");
  }
}
