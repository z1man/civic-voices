import { and, eq } from "drizzle-orm";
import type { SeedContext } from "@/lib/seed/types";
import { blogPosts } from "./schema";
import { readingMinutes } from "./service";

/**
 * Idempotent seed (no Server Actions or request APIs). Production: nothing — members write the blog
 * (no invented student posts). Development with demo accounts: one published welcome post by
 * leader_demo and one private draft by member_demo, so the public blog, Blog Studio, the review console
 * and the hub widget have content.
 */

const WELCOME_SLUG = "welcome-to-the-civic-voices-blog";

const WELCOME_BODY = `Civic Voices meets on **Tuesdays from 4:20 to 5:20 PM** at BASIS Independent Bellevue, starting in January. This blog is where members share what we learn along the way.

## What you'll read here

- **Meeting recaps** — the big ideas from each session, written by members.
- **Workshop takeaways** — tips from our writing workshops, including sessions with guests from the AWS technical writing team.
- **Speeches and stories** — reflections on practicing public speaking, one step at a time.
- **Community ideas** — the issues that matter to us here in Bellevue, and the volunteering we explore together.

## How a post gets published

Every post starts as a draft in Blog Studio. When a writer submits it, a student leader or our advisor reads it, suggests changes if needed, and then publishes it here. We only ever show each writer's display name.

> Have an idea for a post? Members can start a draft anytime in Blog Studio.`;

const DRAFT_TITLE = "What I learned from my first impromptu speech";

const DRAFT_BODY = `My hands were shaking when I drew my first Table Topics card. Here's what helped me get through the next minute:

1. **Pause before you start.** Two seconds feels long, but it gives your brain time to catch up.
2. **Pick one example.** One clear story beats three rushed ones.

_Still writing — more tips coming soon!_`;

export async function seed({ db, env, demo, log }: SeedContext): Promise<void> {
  if (env !== "development" || (!demo.leaderId && !demo.memberId)) {
    log("No demo posts — members write the blog in Blog Studio.");
    return;
  }

  if (demo.leaderId) {
    const [existing] = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, WELCOME_SLUG)).limit(1);
    if (!existing) {
      const now = new Date();
      await db.insert(blogPosts).values({
        slug: WELCOME_SLUG,
        title: "Welcome to the Civic Voices blog",
        excerpt: "What you'll find here this spring — and how members can share their own stories.",
        body: WELCOME_BODY,
        coverEmoji: "newspaper",
        tone: "berry",
        tags: ["club-news"],
        authorId: demo.leaderId,
        status: "published",
        moderationStatus: "published",
        submittedAt: now,
        publishedAt: now,
        reviewedAt: now,
        readingMinutes: readingMinutes(WELCOME_BODY),
      });
      log("Demo: published the welcome post by @leader_demo.");
    }
  }

  if (demo.memberId) {
    const [existing] = await db
      .select({ id: blogPosts.id })
      .from(blogPosts)
      .where(and(eq(blogPosts.authorId, demo.memberId), eq(blogPosts.title, DRAFT_TITLE)))
      .limit(1);
    if (!existing) {
      await db.insert(blogPosts).values({
        title: DRAFT_TITLE,
        body: DRAFT_BODY,
        coverEmoji: "microphone",
        tone: "coral",
        tags: ["public-speaking"],
        authorId: demo.memberId,
        status: "draft",
        readingMinutes: readingMinutes(DRAFT_BODY),
      });
      log("Demo: added a private draft for @member_demo.");
    }
  }
}

/** Exported for tests (the demo text must pass the word / personal-info filter). */
export const DEMO_TEXT = { WELCOME_BODY, DRAFT_BODY };
