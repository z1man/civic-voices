/**
 * Pure volunteer logic (client-safe, unit tested): hours, dates, school years, age filters, reward math,
 * service-record grouping and small formatting helpers.
 */
import { format } from "date-fns";
import type { BadgeId } from "@/lib/badges/catalog";
import {
  AGE_FILTERS, HOUR_BADGES, OPPORTUNITY_CATEGORIES, RESERVED_OPPORTUNITY_IDS, VOLUNTEER_LIMITS, type OpportunityCategory,
} from "./constants";

// ---------------------------------------------------------------------------------------------
// Days (club-local calendar days written as YYYY-MM-DD)
// ---------------------------------------------------------------------------------------------

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isValidDay(value: string): boolean {
  const match = DAY.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (y < 1900 || y > 2999) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Add whole days to a YYYY-MM-DD key (calendar math, no time zones involved). */
export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** Format a YYYY-MM-DD key with a date-fns pattern without shifting it to another day. */
export function formatDay(day: string, pattern = "MMM d, yyyy"): string {
  const [y, m, d] = day.split("-").map(Number);
  return format(new Date(y, m - 1, d), pattern);
}

/**
 * Why a served-on day can't be logged, or null when it's fine. `today` is the club day
 * (`clubDayKey(now)`): no future dates, and nothing older than the past year.
 */
export function servedOnError(day: string, today: string, maxAgeDays: number = VOLUNTEER_LIMITS.maxLogAgeDays): string | null {
  if (!isValidDay(day)) return "Choose the date you served.";
  if (day > today) return "You can't log hours for a future date.";
  if (day < addDays(today, -maxAgeDays)) return "You can log service from the past year only.";
  return null;
}

// ---------------------------------------------------------------------------------------------
// Hours and rewards
// ---------------------------------------------------------------------------------------------

/** Hours are logged in quarter hours (0.25, 0.5, 0.75, …). */
export function isQuarterHour(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value * 4 - Math.round(value * 4)) < 1e-9;
}

/** Round to two decimals (the column is numeric(4,2)); also cleans up float sums. */
export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

/** "2.5", "12", "1,204.75". */
export function formatHours(hours: number): string {
  return roundHours(hours).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** "1 hour", "2.5 hours". */
export function hoursLabel(hours: number): string {
  return `${formatHours(hours)} ${roundHours(hours) === 1 ? "hour" : "hours"}`;
}

/** "2 h 30 min", "45 min" — helper text next to decimal hours. */
export function hoursAsDuration(hours: number): string {
  const minutes = Math.round(hours * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** XP and coins for approved hours: the per-hour rule (`REWARDS.volunteer_hours`) × hours, rounded. */
export function rewardForHours(hours: number, perHour: { xp: number; coins: number }): { xp: number; coins: number } {
  return { xp: Math.round(perHour.xp * hours), coins: Math.round(perHour.coins * hours) };
}

/** The next hours badge to work toward (null once every hours badge is earned). */
export function nextHourBadge(approvedHours: number): { hours: number; badgeId: BadgeId; remaining: number; progress: number } | null {
  const next = HOUR_BADGES.find((badge) => approvedHours < badge.hours);
  if (!next) return null;
  return { ...next, remaining: roundHours(next.hours - approvedHours), progress: Math.max(0, Math.min(1, approvedHours / next.hours)) };
}

// ---------------------------------------------------------------------------------------------
// School years (Aug 1 – Jul 31) for the printable record
// ---------------------------------------------------------------------------------------------

/** School-year key for a club day: "2026-12-05" → "2026-27", "2027-03-01" → "2026-27". */
export function schoolYearOf(day: string): string {
  const [y, m] = day.split("-").map(Number);
  const start = m >= 8 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function isSchoolYearKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}$/.test(value)) return false;
  const start = Number(value.slice(0, 4));
  return value.slice(5) === String((start + 1) % 100).padStart(2, "0");
}

/** "2026-27" → "2026–27 school year". */
export function schoolYearLabel(key: string): string {
  return `${key.replace("-", "–")} school year`;
}

/** First and last day of a school year key. */
export function schoolYearRange(key: string): { from: string; to: string } {
  const start = Number(key.slice(0, 4));
  return { from: `${start}-08-01`, to: `${start + 1}-07-31` };
}

// ---------------------------------------------------------------------------------------------
// Listings
// ---------------------------------------------------------------------------------------------

/** "2026-12" → "Dec 2026". */
export function formatVerified(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  return format(new Date(Number(match[1]), Number(match[2]) - 1, 1), "MMM yyyy");
}

/** "https://www.hopelink.org/ways-to-help/" → "hopelink.org". */
export function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** An http(s) link with a real-looking host and no embedded credentials. */
export function isSafeWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password && /\.[a-z]{2,}$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export const OPPORTUNITY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isOpportunityId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && OPPORTUNITY_ID_PATTERN.test(value) && !RESERVED_OPPORTUNITY_IDS.includes(value);
}

/** kebab-case listing id: "Hopelink · Food market volunteer" → "hopelink-food-market-volunteer". */
export function slugify(text: string, max = 60): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const trimmed = slug.slice(0, max).replace(/-+$/g, "");
  return trimmed && !RESERVED_OPPORTUNITY_IDS.includes(trimmed) ? trimmed : `opportunity-${trimmed || "listing"}`.slice(0, max);
}

export type AgeFields = { minAge: number | null; maxAge: number | null; withAdultUnder: number | null };

/** Whether a listing fits an age: "unknown" when the organization didn't post an age requirement. */
export function ageFit(listing: Pick<AgeFields, "minAge" | "maxAge">, age: number): "yes" | "no" | "unknown" {
  if (listing.minAge === null) return "unknown";
  if (age < listing.minAge) return "no";
  if (listing.maxAge !== null && age > listing.maxAge) return "no";
  return "yes";
}

/** True when someone this age must bring a parent, guardian or other adult. */
export function needsAdultAt(listing: Pick<AgeFields, "withAdultUnder">, age: number): boolean {
  return listing.withAdultUnder !== null && age < listing.withAdultUnder;
}

/** Short structured age label for cards: "Ages 12–18", "16+", "All ages · under 14 with an adult". */
export function ageSummary(listing: AgeFields): string | null {
  if (listing.minAge === null) return null;
  const range =
    listing.minAge === 0
      ? listing.maxAge === null ? "All ages" : `Up to age ${listing.maxAge}`
      : listing.maxAge === null ? `Ages ${listing.minAge}+` : `Ages ${listing.minAge}–${listing.maxAge}`;
  return listing.withAdultUnder !== null ? `${range} · under ${listing.withAdultUnder} with an adult` : range;
}

export function parseAge(value: unknown): number | null {
  const age = typeof value === "string" && /^\d{1,2}$/.test(value) ? Number(value) : NaN;
  return (AGE_FILTERS as readonly number[]).includes(age) ? age : null;
}

export function parseCategory(value: unknown): OpportunityCategory | null {
  return typeof value === "string" && (OPPORTUNITY_CATEGORIES as readonly string[]).includes(value) ? (value as OpportunityCategory) : null;
}

// ---------------------------------------------------------------------------------------------
// Service record
// ---------------------------------------------------------------------------------------------

/** Collapse whitespace so "Hopelink " and "hopelink" group together. */
export function normalizeOrganization(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export type RecordEntry = { id: string; organization: string; activity: string; servedOn: string; hours: number };
export type RecordGroup = { key: string; organization: string; hours: number; entries: RecordEntry[]; firstDay: string; lastDay: string };
export type ServiceRecordTotals = { groups: RecordGroup[]; totalHours: number; count: number; firstDay: string | null; lastDay: string | null };

/**
 * Group approved entries by organization (case-insensitive), alphabetically, with entries oldest first.
 * The most recent spelling of an organization's name is shown.
 */
export function groupServiceRecord(entries: readonly RecordEntry[]): ServiceRecordTotals {
  const sorted = [...entries].sort((a, b) => a.servedOn.localeCompare(b.servedOn) || a.id.localeCompare(b.id));
  const groups = new Map<string, RecordGroup>();
  for (const entry of sorted) {
    const organization = normalizeOrganization(entry.organization);
    const key = organization.toLowerCase();
    const group = groups.get(key) ?? { key, organization, hours: 0, entries: [], firstDay: entry.servedOn, lastDay: entry.servedOn };
    group.organization = organization;
    group.hours = roundHours(group.hours + entry.hours);
    group.entries.push(entry);
    group.lastDay = entry.servedOn;
    groups.set(key, group);
  }
  const list = [...groups.values()].sort((a, b) => a.organization.localeCompare(b.organization, "en-US", { sensitivity: "base" }));
  return {
    groups: list,
    totalHours: roundHours(sorted.reduce((sum, entry) => sum + entry.hours, 0)),
    count: sorted.length,
    firstDay: sorted[0]?.servedOn ?? null,
    lastDay: sorted.at(-1)?.servedOn ?? null,
  };
}
