import { describe, expect, it } from "vitest";
import type { SeedContext } from "@/lib/seed/types";
import { clubDateTime } from "@/lib/time";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { classesClasses, classesSessions, classesSubmissions } from "../schema";
import { DEMO_CLASS_ID, seed } from "../seed";
import { getOverview, getPeople } from "../staff/queries";

const t = setupTestDb();

async function setup() {
  const leader = await createTestUser(t.db, { displayName: "Leo K.", role: "leader" });
  const member = await createTestUser(t.db, { displayName: "Maya R." });
  const context: SeedContext = { db: t.db, env: "development", adminId: leader.id, demo: { leaderId: leader.id, memberId: member.id }, log: () => {} };
  return { leader, context };
}

describe("the demo class", () => {
  it("is added once, and its story fits the moment even while a session is running", async () => {
    const { leader, context } = await setup();
    // Wednesday, half an hour into the weekly session.
    const now = clubDateTime("2027-01-13", "17:00");
    await seed(context, { now });
    await seed(context, { now: clubDateTime("2027-02-03", "09:00") });

    const sessions = await t.db.select().from(classesSessions).orderBy(classesSessions.startsAt);
    expect(sessions.map((session) => session.startsAt)).toEqual(["2027-01-06", "2027-01-13", "2027-01-20"].map((day) => clubDateTime(day, "16:30")));
    const overview = await getOverview(leader, DEMO_CLASS_ID, { now });
    expect(overview.nextSession?.id).toBe(sessions[1].id);
    expect(overview.stats).toMatchObject({ students: 1, waiting: 0, attendance: 100, average: 90 });
    expect(overview.unmarked).toEqual([]);
  });

  it("never puts returned work in the future", async () => {
    const { leader, context } = await setup();
    const now = clubDateTime("2027-01-13", "17:31");
    await seed(context, { now });
    const [work] = await t.db.select().from(classesSubmissions);
    expect(work.submittedAt!.getTime()).toBeLessThan(work.returnedAt!.getTime());
    expect(work.returnedAt!.getTime()).toBeLessThan(now.getTime());
    expect((await getPeople(leader, DEMO_CLASS_ID, { now })).students).toHaveLength(1);
  });

  it("stays out of production, and needs both demo accounts", async () => {
    const { context } = await setup();
    await seed({ ...context, env: "production" });
    await seed({ ...context, demo: { ...context.demo, memberId: undefined } });
    expect(await t.db.select().from(classesClasses)).toEqual([]);
  });
});
