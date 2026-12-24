import "server-only";
import { asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { ownerOf, resourceVersion } from "./access";
import { RESOURCE_TYPE } from "./constants";
import { setResourceStatus } from "./mutations";
import { resourcesItems } from "./schema";
import { isResourceId } from "./service";

const t = resourcesItems;
/** Waiting since it was shared, or since its last edit. */
const waitingSince = sql<Date>`coalesce(${t.editedAt}, ${t.createdAt})`.mapWith(t.createdAt);

function selectItems() {
  return db
    .select({ item: t, name: user.name, since: waitingSince })
    .from(t)
    .leftJoin(user, eq(user.id, sql`coalesce(${t.authorId}, ${t.createdBy})`))
    .$dynamic();
}

function toItem({ item, name, since }: Awaited<ReturnType<typeof selectItems>>[number]): ModerationItem {
  // Where the link goes comes first: that is what a reviewer decides about.
  const lead = [item.url && `Link: ${item.url}`, item.description].filter(Boolean).join("\n");
  return {
    id: item.id,
    type: RESOURCE_TYPE,
    title: item.title,
    excerpt: lead,
    fullText: [lead, item.audience && `For: ${item.audience}`, item.body && `\n${item.body}`].filter(Boolean).join("\n"),
    version: resourceVersion(item),
    authorId: ownerOf(item) ?? "",
    // A leader who put a new link on a member's resource doesn't decide about it either.
    subjectId: item.createdBy !== item.authorId ? (item.createdBy ?? undefined) : undefined,
    authorName: name ?? "the club",
    createdAt: since,
    status: item.status,
    href: `/resources/${item.id}`,
    flags: item.flags,
  };
}

/** Library resources in the shared moderation queue and reports. */
export const moderationSources: ModerationSource[] = [
  {
    type: RESOURCE_TYPE,
    label: "Library resources",
    listPending: async (limit = 50) => {
      const rows = await selectItems()
        .where(eq(t.status, "pending"))
        .orderBy(asc(waitingSince), asc(t.id))
        .limit(Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 500) : 50);
      return rows.map(toItem);
    },
    countPending: async () => {
      const [row] = await db.select({ n: count() }).from(t).where(eq(t.status, "pending"));
      return Number(row?.n ?? 0);
    },
    getItem: async (id) => {
      if (!isResourceId(id)) return null;
      const [row] = await selectItems().where(eq(t.id, id)).limit(1);
      return row ? toItem(row) : null;
    },
    setStatus: (id, status, actorId, _note, expectedVersion) => setResourceStatus(id, status, actorId, { expectedVersion }),
    approvedNotice: { title: "Your resource is in the library", body: "A moderator approved it, so every member can find it now. Thanks for sharing!" },
  },
];
