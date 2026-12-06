/**
 * Pure feedback helpers (client-safe, unit tested): titles, excerpts, page paths, device summaries.
 */
import { FEEDBACK_LIMITS, OPEN_FEEDBACK_STATUSES, type FeedbackContext, type FeedbackStatus } from "./constants";

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Shorten on a word boundary, adding "…" when cut. */
export function truncateWords(text: string, max: number): string {
  const clean = collapse(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
}

/** Plain-text preview of Markdown-ish text. */
export function excerpt(text: string, max = 220): string {
  const plain = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#~]+/g, "")
    .replace(/^\s*[-+]\s+/gm, "");
  return truncateWords(plain, max);
}

/** The member's summary, or the first line of the message when they left it blank. */
export function deriveTitle(title: string, body: string): string {
  const own = collapse(title);
  if (own) return own.slice(0, FEEDBACK_LIMITS.title);
  const firstLine = body.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? body;
  return truncateWords(excerpt(firstLine, 200), 80) || "Feedback";
}

/**
 * Keep only a same-site path (no query string or fragment, which can hold codes or tokens), with
 * repeated slashes collapsed so it can never become a protocol-relative link ("//other.site").
 * Segments that name a member are replaced (see `redactPagePath`). Returns null for anything that
 * isn't a plain in-app path.
 */
export function sanitizePagePath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  const base = "https://civicvoices.invalid";
  let path: string;
  try {
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    path = redactPagePath(url.pathname.replace(/\/{2,}/g, "/"));
  } catch {
    return null;
  }
  // The redaction placeholder is the only allowed bracket, so cleaning a cleaned path keeps it.
  const checked = path.replace(/^\/u\/\[username\]/, "/u/x");
  if (!/^\/[\w\-./~%@]*$/.test(checked) || path.startsWith("/api/")) return null;
  return path.length > FEEDBACK_LIMITS.pagePath ? path.slice(0, FEEDBACK_LIMITS.pagePath) : path;
}

/**
 * Replace path segments that identify a member, e.g. "/u/alice_s/…" → "/u/[username]/…", so a page
 * path can't undo the AI agent's pseudonyms. Add new member-named routes here. Idempotent.
 */
export function redactPagePath(path: string): string {
  return path.replace(/^\/u\/[^/]+/, "/u/[username]");
}

/** True for a stored path that is safe to render as an in-app link. */
export function isLinkablePath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("[");
}

/** Device details the member chose to attach plus server-known facts, all bounded. */
export function buildContext(
  input: { viewport?: string; theme?: "light" | "dark"; reducedMotion?: boolean } | null,
  server: { userAgent?: string | null; appVersion?: string | null },
): FeedbackContext {
  const context: FeedbackContext = {};
  if (input?.viewport && /^\d{2,5}x\d{2,5}$/.test(input.viewport)) context.viewport = input.viewport;
  if (input?.theme === "light" || input?.theme === "dark") context.theme = input.theme;
  if (typeof input?.reducedMotion === "boolean") context.reducedMotion = input.reducedMotion;
  const agent = server.userAgent?.replace(/[^\x20-\x7E]/g, "").trim();
  if (input && agent) context.userAgent = agent.slice(0, 300);
  const version = server.appVersion?.trim();
  if (version) context.appVersion = version.slice(0, 40);
  return context;
}

const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/Firefox\/(\d+)/, "Firefox"],
  [/FxiOS\/(\d+)/, "Firefox"],
  [/CriOS\/(\d+)/, "Chrome"],
  [/Chrome\/(\d+)/, "Chrome"],
  [/Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Windows NT/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
];

/** "Chrome 131 · Windows" from a user-agent string (best effort; "Unknown browser" otherwise). */
export function describeUserAgent(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown browser";
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent));
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const name = browser ? `${browser[1]} ${browser[0].exec(userAgent)?.[1] ?? ""}`.trim() : "Unknown browser";
  return system ? `${name} · ${system}` : name;
}

export function isOpenStatus(status: FeedbackStatus): boolean {
  return OPEN_FEEDBACK_STATUSES.includes(status);
}

/** True while the author spoke last and the item is still open. */
export function needsTeamReply(item: { status: FeedbackStatus; memberActivityAt: Date; teamReplyAt: Date | null }): boolean {
  if (!isOpenStatus(item.status)) return false;
  return !item.teamReplyAt || item.memberActivityAt.getTime() > item.teamReplyAt.getTime();
}

/** "#12" */
export function feedbackRef(number: number): string {
  return `#${number}`;
}
