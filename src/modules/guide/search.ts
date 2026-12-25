import "server-only";
import { matchExcerpt } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { matchEntries } from "./match";
import { chaptersFor, guideEntries } from "./service";

/** Step-by-step instructions for what the viewer can do ("turn in", "waitlist"). */
const guide: SearchSource = {
  type: "guide",
  label: "User guide",
  tone: "teal",
  async search(viewer, query, limit) {
    const chapters = chaptersFor(viewer.role);
    return matchEntries(guideEntries(chapters), query, chapters, { every: true })
      .slice(0, limit)
      .map((entry) => ({ id: entry.href, title: entry.title, excerpt: matchExcerpt(entry.text, query), href: entry.href, meta: entry.context, emoji: entry.emoji }));
  },
};

export const searchSources: SearchSource[] = [guide];
