import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { KIND_META, TOPIC_META } from "./constants";
import { listCollections } from "./queries";
import { resourcesItems } from "./schema";
import { sourceLabel } from "./service";

const t = resourcesItems;

/** Approved resources only, for everyone (like the library page). */
const resources: SearchSource = {
  type: "resource",
  label: "Library resources",
  tone: "leaf",
  async search(_viewer, query, limit) {
    const rows = await db
      .select({ id: t.id, title: t.title, description: t.description, body: t.body, url: t.url, source: t.source, kind: t.kind, topic: t.topic })
      .from(t)
      .where(and(eq(t.status, "published"), matchesAll(query, [t.title, t.description, t.audience, t.urlKey, t.body])))
      .orderBy(titleRank(t.title, query), desc(t.featured), desc(t.publishedAt))
      .limit(limit);
    return rows.map((item) => ({
      id: item.id,
      title: item.title,
      excerpt: matchExcerpt([item.description, item.body].filter(Boolean).join("\n\n"), query),
      href: `/resources/${item.id}`,
      meta: `${KIND_META[item.kind].label} · ${TOPIC_META[item.topic].label} · ${sourceLabel(item)}`,
      emoji: TOPIC_META[item.topic].emoji,
    }));
  },
};

/** Published collections, matched on their title or description. */
const collections: SearchSource = {
  type: "collection",
  label: "Resource collections",
  tone: "leaf",
  async search(_viewer, query, limit) {
    const matches = (await listCollections()).filter((collection) => {
      const text = `${collection.title} ${collection.description}`.toLowerCase();
      return query.terms.every((term) => text.includes(term));
    });
    return matches.slice(0, limit).map((collection) => ({
      id: collection.id,
      title: collection.title,
      excerpt: collection.description,
      href: `/resources/collections/${collection.slug}`,
      meta: collection.itemCount === 1 ? "1 resource" : `${collection.itemCount} resources`,
      emoji: collection.emoji,
    }));
  },
};

export const searchSources: SearchSource[] = [resources, collections];
