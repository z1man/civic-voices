import "server-only";
import type { SessionUser } from "@/lib/auth/types";
import type { SearchGroup, SearchQuery, SearchSource } from "@/lib/search/types";
import { SEARCH_SOURCES } from "./sources";

export type SearchOptions = {
  /** Results per group. */
  limit: number;
  /** Only this kind of content (a `SearchSource.type`). */
  type?: string | null;
  /** Override the registry (tests). */
  sources?: readonly SearchSource[];
};

/**
 * Search every module at once. Each source applies its own visibility rules for `viewer`. A source that fails is
 * logged and skipped, so one broken module never takes search down. Groups without matches are dropped.
 */
export async function searchSite(viewer: SessionUser, query: SearchQuery, opts: SearchOptions): Promise<SearchGroup[]> {
  const sources = (opts.sources ?? SEARCH_SOURCES).filter((source) => !opts.type || source.type === opts.type);
  const groups = await Promise.all(
    sources.map(async (source): Promise<SearchGroup> => {
      const base = { type: source.type, label: source.label, tone: source.tone };
      try {
        const found = await source.search(viewer, query, opts.limit + 1);
        return { ...base, results: found.slice(0, opts.limit), hasMore: found.length > opts.limit };
      } catch (error) {
        console.error(`[search] source "${source.type}" failed`, error);
        return { ...base, results: [], hasMore: false };
      }
    }),
  );
  return groups.filter((group) => group.results.length > 0);
}

/** A `?type=` value that names a registered source, or null. */
export function parseSearchType(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" && SEARCH_SOURCES.some((source) => source.type === value) ? value : null;
}
