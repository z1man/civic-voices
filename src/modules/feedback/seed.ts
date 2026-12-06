// Feedback seed: production starts empty (real feedback only). Development gets a small demo
// conversation for member_demo and one published update so every page has something to show.
import { and, eq } from "drizzle-orm";
import type { SeedContext } from "@/lib/seed/types";
import { feedbackItems, feedbackReplies, feedbackUpdates } from "./schema";

const DEMO_UPDATE_ID = "6b1d2f1e-4a59-4c55-9a43-0f3b8c7e2a10";

export async function seed({ db, env, adminId, demo, log }: SeedContext): Promise<void> {
  if (env !== "development" || !demo.memberId) {
    log("Feedback ready (no seeded content).");
    return;
  }
  const memberId = demo.memberId;

  async function demoItem(values: Omit<typeof feedbackItems.$inferInsert, "authorId">) {
    const [existing] = await db
      .select({ id: feedbackItems.id })
      .from(feedbackItems)
      .where(and(eq(feedbackItems.authorId, memberId), eq(feedbackItems.title, values.title)))
      .limit(1);
    if (existing) return null;
    const [item] = await db.insert(feedbackItems).values({ ...values, authorId: memberId }).returning({ id: feedbackItems.id });
    return item.id;
  }

  const timerItem = await demoItem({
    kind: "bug",
    title: "The timer's yellow light is hard to see in dark mode",
    body: "On the speech timer, the yellow light looks almost the same as the background when dark mode is on. I had to squint during practice.",
    status: "in_progress",
    pagePath: "/speech/timer",
    context: { viewport: "1280x800", theme: "dark", reducedMotion: false, appVersion: "dev" },
  });
  if (timerItem) {
    await db.insert(feedbackReplies).values({
      itemId: timerItem,
      authorKind: "agent",
      statusTo: "in_progress",
      body: "Thanks for spotting this! I can reproduce it: the yellow light doesn't have enough contrast against the dark background. I'm making it brighter in dark mode and will post here when the fix is live.",
    });
    await db.update(feedbackItems).set({ teamReplyAt: new Date() }).where(eq(feedbackItems.id, timerItem));
  }

  const streakItem = await demoItem({
    kind: "idea",
    title: "Could the daily challenge show a streak calendar?",
    body: "It would be fun to see which days I finished the daily challenge, like a little calendar with checkmarks.",
    status: "planned",
    pagePath: "/practice/daily",
    context: { viewport: "390x844", theme: "light", appVersion: "dev" },
  });
  if (streakItem) {
    await db.insert(feedbackReplies).values({
      itemId: streakItem,
      authorId: adminId,
      authorKind: "staff",
      statusTo: "planned",
      body: "Great idea — a weekly view would fit right next to your history. It's on the list for a future update.",
    });
    await db.update(feedbackItems).set({ teamReplyAt: new Date() }).where(eq(feedbackItems.id, streakItem));
  }

  await db
    .insert(feedbackUpdates)
    .values({
      id: DEMO_UPDATE_ID,
      title: "Feedback is open: tell us what to fix or build next",
      kind: "new",
      status: "published",
      authorKind: "staff",
      createdBy: adminId,
      publishedBy: adminId,
      publishedAt: new Date(),
      body: [
        "You can now send feedback from any page in the members hub. Press **Feedback** at the top of the screen.",
        "",
        "- Tell us when something is broken",
        "- Share an idea for a feature or a game",
        "- Point out a typo or a confusing question",
        "",
        "Only you, the club advisor, and the AI assistant that helps build this site can read your feedback. You'll get a notification when someone replies.",
      ].join("\n"),
    })
    .onConflictDoNothing({ target: feedbackUpdates.id });
  log(`Feedback demo ready${timerItem || streakItem ? " (2 conversations for member_demo)" : ""}.`);
}
