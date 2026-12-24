import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matchesAll, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { volunteerOpportunities } from "./schema";

const opportunities: SearchSource = {
  type: "opportunity",
  label: "Volunteer opportunities",
  tone: "leaf",
  async search(_viewer, query, limit) {
    const rows = await db
      .select()
      .from(volunteerOpportunities)
      .where(
        and(
          eq(volunteerOpportunities.active, true),
          matchesAll(query, [volunteerOpportunities.title, volunteerOpportunities.org, volunteerOpportunities.description, volunteerOpportunities.location]),
        ),
      )
      .orderBy(titleRank(volunteerOpportunities.title, query), asc(volunteerOpportunities.org))
      .limit(limit);
    return rows.map((listing) => ({
      id: listing.id,
      title: listing.title,
      excerpt: listing.description,
      href: `/volunteer/${listing.id}`,
      meta: listing.org,
      emoji: "handshake",
    }));
  },
};

export const searchSources: SearchSource[] = [opportunities];
