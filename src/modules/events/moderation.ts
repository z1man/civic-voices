import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { contentVersion } from "@/lib/moderation/version";
import { EVENT_IDEA_TYPE } from "./constants";
import { moderateIdea } from "./idea-mutations";
import { eventsIdeas } from "./schema";
import { ideaHref } from "./service";

function safeLimit(limit = 50): number {
  return Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 500) : 50;
}

async function items(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db
    .select({
      id: eventsIdeas.id,
      title: eventsIdeas.title,
      details: eventsIdeas.details,
      authorId: eventsIdeas.authorId,
      authorName: user.name,
      createdAt: eventsIdeas.createdAt,
      status: eventsIdeas.status,
      flags: eventsIdeas.flags,
    })
    .from(eventsIdeas)
    .innerJoin(user, eq(user.id, eventsIdeas.authorId))
    .where(id ? eq(eventsIdeas.id, id) : eq(eventsIdeas.status, "pending"))
    .orderBy(asc(eventsIdeas.createdAt))
    .limit(id ? 1 : safeLimit(limit));
  return rows.map(({ details, ...row }) => ({
    ...row,
    type: EVENT_IDEA_TYPE,
    excerpt: details.slice(0, 500),
    fullText: details,
    version: contentVersion(row.title, details),
    href: ideaHref(row.id),
  }));
}

/**
 * Event ideas in the shared moderation queue and reports. Items carry their real author, so student leaders
 * never review their own ideas.
 */
export const moderationSources: ModerationSource[] = [
  {
    type: EVENT_IDEA_TYPE,
    label: "Event ideas",
    listPending: (limit) => items(undefined, limit),
    countPending: async () => {
      const [row] = await db.select({ n: count() }).from(eventsIdeas).where(eq(eventsIdeas.status, "pending"));
      return Number(row?.n ?? 0);
    },
    getItem: async (id) => (await items(id))[0] ?? null,
    setStatus: moderateIdea,
    approvedNotice: { title: "Your event idea is on the board", body: "A moderator approved it. Other members can vote for it now." },
  },
];
