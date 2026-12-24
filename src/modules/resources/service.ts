/**
 * Pure library logic (client-safe, unit tested): link normalization, list filters, labels.
 */
import { addMonths, isMonthKey } from "@/lib/dates";
import type { ContentStatus } from "@/lib/moderation/types";
import { countWords, normalizeSearch, parsePage, safeHttpsUrl, urlHost } from "@/lib/text";
import {
  RECHECK_AFTER_MONTHS, RESOURCE_KINDS, RESOURCE_SORTS, RESOURCE_SOURCES, RESOURCE_TOPICS, STAFF_VIEWS, TOPIC_META,
  type ResourceKind, type ResourceSort, type ResourceSource, type ResourceTopic, type StaffView,
} from "./constants";

// ---------------------------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------------------------

const TRACKING_PARAM =
  /^(?:utm_\w+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|twclid|ttclid|igshid|igsh|mc_cid|mc_eid|mkt_tok|_hsenc|_hsmi|vero_id|oly_enc_id|oly_anon_id|ref|ref_src|ref_url)$/i;
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "youtu.be"]);
const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "v.gd", "buff.ly", "rebrand.ly", "cutt.ly", "shorturl.at", "rb.gy",
  "tiny.cc", "lnkd.in", "t.ly", "s.id", "bl.ink", "adf.ly", "soo.gd", "qr.ae",
]);

function trackingFree(url: URL): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of url.searchParams) if (!TRACKING_PARAM.test(name)) params.append(name, value);
  return params;
}

/** A link someone typed → a safe https address without tracking parameters, or null. */
export function cleanUrl(value: string): string | null {
  const safe = safeHttpsUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  // Leave the query exactly as typed unless something has to go (some sites are picky about encoding).
  if ([...url.searchParams.keys()].some((name) => TRACKING_PARAM.test(name))) url.search = trackingFree(url).toString();
  return url.toString();
}

/** Link shorteners hide where a link goes, so a reviewer can't judge it from the address. */
export function isShortenedLink(value: string): boolean {
  return SHORTENERS.has(urlHost(value).toLowerCase());
}

function youtubeId(url: URL, host: string): string | null {
  const [first = "", second = ""] = url.pathname.split("/").filter(Boolean);
  const id = host === "youtu.be" ? first : first === "watch" ? url.searchParams.get("v") : /^(?:shorts|embed|live|v)$/.test(first) ? second : null;
  return id && /^[\w-]{6,20}$/.test(id) ? id : null;
}

/**
 * The key two links share when they open the same page: no scheme, "www.", trailing slash, index page, tracking
 * parameters or fragment, and sorted parameters. Null when the link isn't a safe https address.
 */
export function normalizeUrl(value: string): string | null {
  const safe = safeHttpsUrl(value);
  if (!safe) return null;
  const url = new URL(safe);
  const host = `${url.hostname.replace(/^www\./, "").replace(/\.$/, "")}${url.port ? `:${url.port}` : ""}`;
  if (YOUTUBE_HOSTS.has(host)) {
    const id = youtubeId(url, host);
    if (id) return `youtube.com/watch?v=${id}`;
  }
  let path = url.pathname;
  try {
    path = encodeURI(decodeURI(path));
  } catch {
    // Malformed escapes: compare the path as it was typed.
  }
  path = path.replace(/\/{2,}/g, "/").replace(/\/index\.html?$/i, "/").replace(/\/+$/, "");
  const params = trackingFree(url);
  params.sort();
  const query = params.toString();
  return `${host}${path}${query ? `?${query}` : ""}`;
}

/** "archives.gov/founding-docs/constitution-transcript" for display under a link. */
export function displayUrl(value: string): string {
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, "")}${decodeURI(url.pathname).replace(/\/+$/, "")}${url.search}`;
  } catch {
    return value;
  }
}

// ---------------------------------------------------------------------------------------------
// Library filters (all in the URL)
// ---------------------------------------------------------------------------------------------

export type LibraryParams = {
  q: string;
  topic: ResourceTopic | null;
  kind: ResourceKind | null;
  sort: ResourceSort;
  /** Staff picks only. */
  picks: boolean;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function oneOf<T extends string>(values: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (values as readonly string[]).includes(value) ? (value as T) : null;
}

/** Read `/resources` search params defensively (unknown values fall back to the defaults). */
export function parseLibraryParams(raw: RawParams): LibraryParams {
  return {
    q: normalizeSearch(raw.q),
    topic: oneOf(RESOURCE_TOPICS, first(raw.topic)),
    kind: oneOf(RESOURCE_KINDS, first(raw.kind)),
    sort: oneOf(RESOURCE_SORTS, first(raw.sort)) ?? "newest",
    picks: first(raw.picks) === "1",
    page: parsePage(raw.page),
  };
}

/** `/resources` URL for a set of filters; defaults are left out and the page resets unless given. */
export function libraryHref(params: Partial<LibraryParams>): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.topic) search.set("topic", params.topic);
  if (params.kind) search.set("kind", params.kind);
  if (params.picks) search.set("picks", "1");
  if (params.sort && params.sort !== "newest") search.set("sort", params.sort);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return query ? `/resources?${query}` : "/resources";
}

/** True when the list is narrowed (sorting alone doesn't count). */
export function isFiltered(params: Pick<LibraryParams, "q" | "topic" | "kind" | "picks">): boolean {
  return params.q !== "" || params.topic !== null || params.kind !== null || params.picks;
}

export type StaffParams = {
  view: StaffView;
  q: string;
  topic: ResourceTopic | null;
  source: ResourceSource | null;
  page: number;
};

/** Read `/admin/resources` search params the same way. */
export function parseStaffParams(raw: RawParams): StaffParams {
  return {
    view: oneOf(STAFF_VIEWS, first(raw.view)) ?? "published",
    q: normalizeSearch(raw.q),
    topic: oneOf(RESOURCE_TOPICS, first(raw.topic)),
    source: oneOf(RESOURCE_SOURCES, first(raw.source)),
    page: parsePage(raw.page),
  };
}

export function staffHref(params: Partial<StaffParams>): string {
  const search = new URLSearchParams();
  if (params.view && params.view !== "published") search.set("view", params.view);
  if (params.q) search.set("q", params.q);
  if (params.topic) search.set("topic", params.topic);
  if (params.source) search.set("source", params.source);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return query ? `/admin/resources?${query}` : "/admin/resources";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isResourceId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// ---------------------------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12" → "Dec 2026". */
export function monthYear(month: string): string {
  return isMonthKey(month) ? `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}` : month;
}

/** The newest `verified_at` month that is due for another look when it is `month` now. */
export function recheckCutoff(month: string): string {
  return addMonths(month, -RECHECK_AFTER_MONTHS);
}

/** Minutes to read a guide, at an easy 200 words a minute (at least 1). */
export function readingMinutes(markdown: string): number {
  return Math.max(1, Math.round(countWords(markdown) / 200));
}

/** Where a card says a resource comes from: the site it links to, or who wrote it. */
export function sourceLabel(item: { url: string | null; source: ResourceSource }): string {
  if (item.url) return urlHost(item.url);
  return item.source === "member" ? "Written by a member" : "Civic Voices";
}

/** Q&A form with a link back to this resource. */
export function askHref(item: { id: string; topic: ResourceTopic }): string {
  return `/qa/ask?${new URLSearchParams({ about: `/resources/${item.id}`, tag: TOPIC_META[item.topic].qaTag }).toString()}`;
}

/** Feedback form for a broken link or a mistake. */
export function reportProblemHref(id: string): string {
  return `/feedback/new?${new URLSearchParams({ from: `/resources/${id}`, kind: "content" }).toString()}`;
}

/** What each status means, in the words its author or a moderator needs. */
export function statusNote(status: ContentStatus, own: boolean): string {
  switch (status) {
    case "pending":
      return own
        ? "A club leader or the advisor will look at it soon. Until then, only you and the moderators can see it."
        : "Members can't see it yet.";
    case "hidden":
      return own ? "It isn't in the library, so members can't see it. If you edit it, it will be reviewed again." : "Members can't see it.";
    case "rejected":
      return own
        ? "It wasn't added to the library. You can edit it and send it for review again, or ask a club leader what to change."
        : "Members can't see it.";
    case "published":
      return "Every member can see it.";
  }
}
