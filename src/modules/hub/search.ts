import "server-only";
import { matchExcerpt } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { helpHref, searchHelp } from "./help";

/** Help topics the viewer can see ("turn in", "forgot password"). */
const help: SearchSource = {
  type: "help",
  label: "Help",
  tone: "sun",
  async search(viewer, query, limit) {
    return searchHelp(viewer, query)
      .slice(0, limit)
      .map(({ topic, group }) => ({
        id: topic.id,
        title: topic.question,
        excerpt: matchExcerpt(topic.answer, query),
        href: helpHref(topic.id),
        meta: group.title,
        emoji: group.emoji,
      }));
  },
};

export const searchSources: SearchSource[] = [help];
