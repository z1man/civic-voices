import "server-only";
import { and, asc, count, desc, eq, gte, inArray, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db as defaultDb, type Database } from "@/db";
import { ledger, user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import { ROLES, type AvatarConfig, type Role, type SessionUser } from "@/lib/auth/types";
import { REWARDS } from "@/lib/economy";
import { clubDayKey } from "@/lib/time";
import { assertApprover } from "./access";
import { OPPORTUNITY_CATEGORIES, VOLUNTEER_LIMITS, type LogStatus, type OpportunityCategory, type OpportunitySource } from "./constants";
import { volunteerLogs, volunteerOpportunities } from "./schema";
import {
  addDays, ageFit, groupServiceRecord, isOpportunityId, isSchoolYearKey, nextHourBadge, rewardForHours, roundHours, schoolYearOf,
  schoolYearRange, type ServiceRecordTotals,
} from "./service";

type DbOpts = { db?: Database };
type Viewer = Pick<SessionUser, "role" | "banned" | "consentStatus">;

// ---------------------------------------------------------------------------------------------
// Opportunities
// ---------------------------------------------------------------------------------------------

export type Opportunity = {
  id: string;
  org: string;
  title: string;
  description: string;
  category: OpportunityCategory;
  ageRequirement: string;
  minAge: number | null;
  maxAge: number | null;
  withAdultUnder: number | null;
  location: string;
  url: string;
  verifiedAt: string;
  notes: string;
  active: boolean;
  source: OpportunitySource;
  editedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const opportunityColumns = {
  id: volunteerOpportunities.id,
  org: volunteerOpportunities.org,
  title: volunteerOpportunities.title,
  description: volunteerOpportunities.description,
  category: volunteerOpportunities.category,
  ageRequirement: volunteerOpportunities.ageRequirement,
  minAge: volunteerOpportunities.minAge,
  maxAge: volunteerOpportunities.maxAge,
  withAdultUnder: volunteerOpportunities.withAdultUnder,
  location: volunteerOpportunities.location,
  url: volunteerOpportunities.url,
  verifiedAt: volunteerOpportunities.verifiedAt,
  notes: volunteerOpportunities.notes,
  active: volunteerOpportunities.active,
  source: volunteerOpportunities.source,
  editedAt: volunteerOpportunities.editedAt,
  createdAt: volunteerOpportunities.createdAt,
  updatedAt: volunteerOpportunities.updatedAt,
};

const listingOrder = [asc(volunteerOpportunities.org), asc(volunteerOpportunities.title)];

export type CategoryCounts = Record<OpportunityCategory | "all", number>;

export type OpportunityBrowse = {
  /** Listings that fit the filters (every active listing in the category when no age is chosen). */
  items: Opportunity[];
  /** With an age filter: listings whose organization didn't post an age requirement. */
  checkFirst: Opportunity[];
  total: number;
  /** Chip counts for the current age filter. */
  categoryCounts: CategoryCounts;
};

/** Active listings for /volunteer, filtered by category and the age a member chose. */
export async function listOpportunities(
  filters: { category?: OpportunityCategory | null; age?: number | null } = {},
  opts: DbOpts = {},
): Promise<OpportunityBrowse> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select(opportunityColumns)
    .from(volunteerOpportunities)
    .where(eq(volunteerOpportunities.active, true))
    .orderBy(...listingOrder);
  const age = filters.age ?? null;
  const fitting = age === null ? rows : rows.filter((row) => ageFit(row, age) !== "no");
  const categoryCounts = Object.fromEntries([["all", fitting.length], ...OPPORTUNITY_CATEGORIES.map((c) => [c, 0])]) as CategoryCounts;
  for (const row of fitting) categoryCounts[row.category] += 1;
  const inCategory = filters.category ? fitting.filter((row) => row.category === filters.category) : fitting;
  const items = age === null ? inCategory : inCategory.filter((row) => ageFit(row, age) === "yes");
  const checkFirst = age === null ? [] : inCategory.filter((row) => ageFit(row, age) === "unknown");
  return { items, checkFirst, total: items.length + checkFirst.length, categoryCounts };
}

/** One listing. Archived listings are only visible to the advisor (`volunteer.approve`). */
export async function getOpportunity(viewer: Viewer, id: string, opts: DbOpts = {}): Promise<Opportunity | null> {
  if (!isOpportunityId(id)) return null;
  const database = opts.db ?? defaultDb;
  const [row] = await database.select(opportunityColumns).from(volunteerOpportunities).where(eq(volunteerOpportunities.id, id)).limit(1);
  if (!row) return null;
  if (!row.active && !can(viewer, "volunteer.approve")) return null;
  return row;
}

/** Other active listings, same category first. */
export async function listRelatedOpportunities(listing: Pick<Opportunity, "id" | "category">, limit = 3, opts: DbOpts = {}): Promise<Opportunity[]> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select(opportunityColumns)
    .from(volunteerOpportunities)
    .where(and(eq(volunteerOpportunities.active, true), sql`${volunteerOpportunities.id} <> ${listing.id}`))
    .orderBy(sql`case when ${volunteerOpportunities.category} = ${listing.category} then 0 else 1 end`, ...listingOrder);
  return rows.slice(0, Math.max(0, limit));
}

export type OpportunityOption = { id: string; org: string; title: string; category: OpportunityCategory };

/** Active listings for the "Where did you serve?" picker. */
export async function listOpportunityOptions(opts: DbOpts = {}): Promise<OpportunityOption[]> {
  const database = opts.db ?? defaultDb;
  return database
    .select({ id: volunteerOpportunities.id, org: volunteerOpportunities.org, title: volunteerOpportunities.title, category: volunteerOpportunities.category })
    .from(volunteerOpportunities)
    .where(eq(volunteerOpportunities.active, true))
    .orderBy(...listingOrder);
}

// ---------------------------------------------------------------------------------------------
// Club-wide impact (cooperative total: no names)
// ---------------------------------------------------------------------------------------------

export type ClubImpact = { hours: number; organizations: number; members: number; entries: number };

export async function getClubImpact(opts: DbOpts & { since?: string } = {}): Promise<ClubImpact> {
  const database = opts.db ?? defaultDb;
  const conditions: SQL[] = [eq(volunteerLogs.status, "approved")];
  if (opts.since) conditions.push(gte(volunteerLogs.servedOn, opts.since));
  const [row] = await database
    .select({
      hours: sql<string>`coalesce(sum(${volunteerLogs.hours}), 0)`,
      organizations: sql<number>`count(distinct lower(${volunteerLogs.organization}))::int`,
      members: sql<number>`count(distinct ${volunteerLogs.userId})::int`,
      entries: sql<number>`count(*)::int`,
    })
    .from(volunteerLogs)
    .where(and(...conditions));
  return {
    hours: roundHours(Number(row?.hours ?? 0)),
    organizations: Number(row?.organizations ?? 0),
    members: Number(row?.members ?? 0),
    entries: Number(row?.entries ?? 0),
  };
}

// ---------------------------------------------------------------------------------------------
// A member's own logs (private: callers pass the signed-in viewer)
// ---------------------------------------------------------------------------------------------

export type Reward = { xp: number; coins: number };

export type LogView = {
  id: string;
  opportunityId: string | null;
  /** The linked listing (title + whether it's still listed). */
  opportunity: { id: string; title: string; active: boolean } | null;
  organization: string;
  activity: string;
  servedOn: string;
  hours: number;
  reflection: string;
  status: LogStatus;
  reviewNote: string | null;
  reviewedAt: Date | null;
  reviewerName: string | null;
  /** What was actually granted (from the ledger). */
  reward: Reward;
  createdAt: Date;
  updatedAt: Date;
};

const reviewer = alias(user, "volunteer_reviewer");

const logColumns = {
  id: volunteerLogs.id,
  userId: volunteerLogs.userId,
  opportunityId: volunteerLogs.opportunityId,
  opportunityTitle: volunteerOpportunities.title,
  opportunityActive: volunteerOpportunities.active,
  organization: volunteerLogs.organization,
  activity: volunteerLogs.activity,
  servedOn: volunteerLogs.servedOn,
  hours: volunteerLogs.hours,
  reflection: volunteerLogs.reflection,
  flags: volunteerLogs.flags,
  status: volunteerLogs.status,
  reviewNote: volunteerLogs.reviewNote,
  reviewedAt: volunteerLogs.reviewedAt,
  reviewerName: reviewer.name,
  createdAt: volunteerLogs.createdAt,
  updatedAt: volunteerLogs.updatedAt,
};

type LogRow = {
  id: string; userId: string; opportunityId: string | null; opportunityTitle: string | null; opportunityActive: boolean | null;
  organization: string; activity: string; servedOn: string; hours: number; reflection: string; flags: string[]; status: LogStatus;
  reviewNote: string | null; reviewedAt: Date | null; reviewerName: string | null; createdAt: Date; updatedAt: Date;
};

async function loadRewards(database: Database, logIds: string[]): Promise<Map<string, Reward>> {
  const rewards = new Map<string, Reward>();
  if (!logIds.length) return rewards;
  const rows = await database
    .select({ refId: ledger.refId, currency: ledger.currency, amount: sql<number>`sum(${ledger.amount})::int` })
    .from(ledger)
    .where(and(eq(ledger.reason, "volunteer_hours"), eq(ledger.refType, "volunteer_log"), inArray(ledger.refId, logIds)))
    .groupBy(ledger.refId, ledger.currency);
  for (const row of rows) {
    if (!row.refId) continue;
    const reward = rewards.get(row.refId) ?? { xp: 0, coins: 0 };
    reward[row.currency] += Number(row.amount);
    rewards.set(row.refId, reward);
  }
  return rewards;
}

function toLogView(row: LogRow, rewards: Map<string, Reward>): LogView {
  return {
    id: row.id,
    opportunityId: row.opportunityId,
    opportunity: row.opportunityId && row.opportunityTitle
      ? { id: row.opportunityId, title: row.opportunityTitle, active: row.opportunityActive === true }
      : null,
    organization: row.organization,
    activity: row.activity,
    servedOn: row.servedOn,
    hours: Number(row.hours),
    reflection: row.reflection,
    status: row.status,
    reviewNote: row.reviewNote,
    reviewedAt: row.reviewedAt,
    reviewerName: row.reviewerName,
    reward: rewards.get(row.id) ?? { xp: 0, coins: 0 },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function logsQuery(database: Database) {
  return database
    .select(logColumns)
    .from(volunteerLogs)
    .leftJoin(volunteerOpportunities, eq(volunteerOpportunities.id, volunteerLogs.opportunityId))
    .leftJoin(reviewer, eq(reviewer.id, volunteerLogs.reviewedBy));
}

/** The viewer's own entries, newest service first. */
export async function listMyLogs(
  viewer: Pick<SessionUser, "id" | "banned">,
  filters: { status?: LogStatus | null; limit?: number } = {},
  opts: DbOpts = {},
): Promise<LogView[]> {
  if (viewer.banned) return [];
  const database = opts.db ?? defaultDb;
  const conditions: SQL[] = [eq(volunteerLogs.userId, viewer.id)];
  if (filters.status) conditions.push(eq(volunteerLogs.status, filters.status));
  const rows = await logsQuery(database)
    .where(and(...conditions))
    .orderBy(desc(volunteerLogs.servedOn), desc(volunteerLogs.createdAt))
    .limit(Math.min(Math.max(filters.limit ?? 200, 1), 500));
  const rewards = await loadRewards(database, rows.map((row) => row.id));
  return rows.map((row) => toLogView(row, rewards));
}

export type VolunteerSummary = {
  approvedHours: number;
  approvedCount: number;
  pendingHours: number;
  pendingCount: number;
  rejectedCount: number;
  /** Distinct organizations with approved hours. */
  organizations: number;
  lastServedOn: string | null;
  nextBadge: ReturnType<typeof nextHourBadge>;
};

/** Private totals for one member (hours page, hub widget). Pass the signed-in viewer's own id. */
export async function getVolunteerSummary(userId: string, opts: DbOpts = {}): Promise<VolunteerSummary> {
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({
      approvedHours: sql<string>`coalesce(sum(${volunteerLogs.hours}) filter (where ${volunteerLogs.status} = 'approved'), 0)`,
      approvedCount: sql<number>`(count(*) filter (where ${volunteerLogs.status} = 'approved'))::int`,
      pendingHours: sql<string>`coalesce(sum(${volunteerLogs.hours}) filter (where ${volunteerLogs.status} = 'pending'), 0)`,
      pendingCount: sql<number>`(count(*) filter (where ${volunteerLogs.status} = 'pending'))::int`,
      rejectedCount: sql<number>`(count(*) filter (where ${volunteerLogs.status} = 'rejected'))::int`,
      organizations: sql<number>`(count(distinct lower(${volunteerLogs.organization})) filter (where ${volunteerLogs.status} = 'approved'))::int`,
      lastServedOn: sql<string | null>`max(${volunteerLogs.servedOn})::text`,
    })
    .from(volunteerLogs)
    .where(eq(volunteerLogs.userId, userId));
  const approvedHours = roundHours(Number(row?.approvedHours ?? 0));
  return {
    approvedHours,
    approvedCount: Number(row?.approvedCount ?? 0),
    pendingHours: roundHours(Number(row?.pendingHours ?? 0)),
    pendingCount: Number(row?.pendingCount ?? 0),
    rejectedCount: Number(row?.rejectedCount ?? 0),
    organizations: Number(row?.organizations ?? 0),
    lastServedOn: row?.lastServedOn ?? null,
    nextBadge: nextHourBadge(approvedHours),
  };
}

/** The viewer's own hours for one listing (detail page). */
export async function getMyOpportunityHours(
  userId: string,
  opportunityId: string,
  opts: DbOpts = {},
): Promise<{ approvedHours: number; pendingHours: number; entries: number }> {
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({
      approvedHours: sql<string>`coalesce(sum(${volunteerLogs.hours}) filter (where ${volunteerLogs.status} = 'approved'), 0)`,
      pendingHours: sql<string>`coalesce(sum(${volunteerLogs.hours}) filter (where ${volunteerLogs.status} = 'pending'), 0)`,
      entries: sql<number>`count(*)::int`,
    })
    .from(volunteerLogs)
    .where(and(eq(volunteerLogs.userId, userId), eq(volunteerLogs.opportunityId, opportunityId)));
  return {
    approvedHours: roundHours(Number(row?.approvedHours ?? 0)),
    pendingHours: roundHours(Number(row?.pendingHours ?? 0)),
    entries: Number(row?.entries ?? 0),
  };
}

export type ServiceRecord = ServiceRecordTotals & {
  /** School years that have approved hours, newest first. */
  years: string[];
  /** The school year shown (null = all approved service). */
  year: string | null;
  /** Display names of the advisors who approved these hours. */
  reviewers: string[];
};

/** The viewer's printable record: approved hours only, grouped by organization. */
export async function getServiceRecord(
  viewer: Pick<SessionUser, "id" | "banned">,
  filters: { year?: string | null } = {},
  opts: DbOpts = {},
): Promise<ServiceRecord> {
  const database = opts.db ?? defaultDb;
  const empty: ServiceRecord = { groups: [], totalHours: 0, count: 0, firstDay: null, lastDay: null, years: [], year: null, reviewers: [] };
  if (viewer.banned) return empty;
  const rows = await database
    .select({
      id: volunteerLogs.id,
      organization: volunteerLogs.organization,
      activity: volunteerLogs.activity,
      servedOn: volunteerLogs.servedOn,
      hours: volunteerLogs.hours,
      reviewerName: reviewer.name,
    })
    .from(volunteerLogs)
    .leftJoin(reviewer, eq(reviewer.id, volunteerLogs.reviewedBy))
    .where(and(eq(volunteerLogs.userId, viewer.id), eq(volunteerLogs.status, "approved")))
    .orderBy(asc(volunteerLogs.servedOn), asc(volunteerLogs.createdAt));
  const years = [...new Set(rows.map((row) => schoolYearOf(row.servedOn)))].sort().reverse();
  const year = isSchoolYearKey(filters.year) && years.includes(filters.year) ? filters.year : null;
  const range = year ? schoolYearRange(year) : null;
  const shown = range ? rows.filter((row) => row.servedOn >= range.from && row.servedOn <= range.to) : rows;
  const totals = groupServiceRecord(shown.map((row) => ({ ...row, hours: Number(row.hours) })));
  const reviewers = [...new Set(shown.map((row) => row.reviewerName).filter((name): name is string => !!name))];
  return { ...totals, years, year, reviewers };
}

// ---------------------------------------------------------------------------------------------
// Advisor review (`volunteer.approve`)
// ---------------------------------------------------------------------------------------------

export const REVIEW_VIEWS = ["pending", "approved", "rejected", "all"] as const;
export type ReviewView = (typeof REVIEW_VIEWS)[number];

export function parseReviewView(value: unknown): ReviewView {
  return typeof value === "string" && (REVIEW_VIEWS as readonly string[]).includes(value) ? (value as ReviewView) : "pending";
}

export type LogMember = { id: string; username: string; displayName: string; role: Role; avatar: AvatarConfig; grade: number | null };

export type ReviewLogView = LogView & {
  member: LogMember;
  flags: string[];
  /** Granted reward for approved entries; what approving would grant otherwise. */
  projectedReward: Reward;
};

export type ReviewCounts = Record<ReviewView, number> & { pendingHours: number };

export async function getReviewCounts(viewer: Viewer, opts: DbOpts = {}): Promise<ReviewCounts> {
  assertApprover(viewer);
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({
      pending: sql<number>`(count(*) filter (where ${volunteerLogs.status} = 'pending'))::int`,
      pendingHours: sql<string>`coalesce(sum(${volunteerLogs.hours}) filter (where ${volunteerLogs.status} = 'pending'), 0)`,
      approved: sql<number>`(count(*) filter (where ${volunteerLogs.status} = 'approved'))::int`,
      rejected: sql<number>`(count(*) filter (where ${volunteerLogs.status} = 'rejected'))::int`,
      all: sql<number>`count(*)::int`,
    })
    .from(volunteerLogs);
  return {
    pending: Number(row?.pending ?? 0),
    pendingHours: roundHours(Number(row?.pendingHours ?? 0)),
    approved: Number(row?.approved ?? 0),
    rejected: Number(row?.rejected ?? 0),
    all: Number(row?.all ?? 0),
  };
}

const memberColumns = {
  memberUsername: user.username,
  memberName: user.name,
  memberRole: user.role,
  memberAvatar: user.avatar,
  memberGrade: user.grade,
};

function pageOf(page: number | undefined, total: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { page: Math.min(Math.max(1, Math.floor(page ?? 1)), totalPages), totalPages };
}

/** The review queue (oldest pending first) and the decision history. */
export async function listLogsForReview(
  viewer: Viewer,
  filters: { view?: ReviewView; page?: number; pageSize?: number } = {},
  opts: DbOpts = {},
): Promise<{ items: ReviewLogView[]; total: number; page: number; totalPages: number }> {
  assertApprover(viewer);
  const database = opts.db ?? defaultDb;
  const view = filters.view ?? "pending";
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 1), 100);
  const where = view === "all" ? undefined : eq(volunteerLogs.status, view);
  const [{ total }] = await database.select({ total: count() }).from(volunteerLogs).where(where);
  const { page, totalPages } = pageOf(filters.page, Number(total), pageSize);
  const order = view === "pending"
    ? [asc(volunteerLogs.createdAt), asc(volunteerLogs.id)]
    : view === "all"
      ? [desc(volunteerLogs.createdAt), desc(volunteerLogs.id)]
      : [desc(volunteerLogs.reviewedAt), desc(volunteerLogs.id)];
  const rows = await database
    .select({ ...logColumns, ...memberColumns })
    .from(volunteerLogs)
    .innerJoin(user, eq(user.id, volunteerLogs.userId))
    .leftJoin(volunteerOpportunities, eq(volunteerOpportunities.id, volunteerLogs.opportunityId))
    .leftJoin(reviewer, eq(reviewer.id, volunteerLogs.reviewedBy))
    .where(where)
    .orderBy(...order)
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const rewards = await loadRewards(database, rows.map((row) => row.id));
  const items = rows.map((row) => {
    const log = toLogView(row, rewards);
    const role = ROLES.find((r) => r === row.memberRole) ?? "guest";
    const rewarded = log.reward.xp > 0 || log.reward.coins > 0;
    return {
      ...log,
      flags: row.flags,
      member: {
        id: row.userId,
        username: row.memberUsername,
        displayName: row.memberName,
        role,
        avatar: toAvatar(row.memberAvatar),
        grade: row.memberGrade,
      },
      // Rewards are granted once per entry: approving it again after a change of mind grants nothing.
      projectedReward: row.status === "approved" ? log.reward : rewarded ? { xp: 0, coins: 0 } : rewardForHours(log.hours, REWARDS.volunteer_hours),
    };
  });
  return { items, total: Number(total), page, totalPages };
}

export type VolunteerAdminStats = {
  approvedHours: number;
  schoolYear: string;
  approvedHoursThisYear: number;
  /** Members with at least one approved entry. */
  members: number;
  activeListings: number;
  archivedListings: number;
};

export async function getVolunteerAdminStats(viewer: Viewer, opts: DbOpts & { now?: Date } = {}): Promise<VolunteerAdminStats> {
  assertApprover(viewer);
  const database = opts.db ?? defaultDb;
  const schoolYear = schoolYearOf(clubDayKey(opts.now ?? new Date()));
  const [allTime, thisYear, [listings]] = await Promise.all([
    getClubImpact({ db: database }),
    getClubImpact({ db: database, since: schoolYearRange(schoolYear).from }),
    database
      .select({
        active: sql<number>`(count(*) filter (where ${volunteerOpportunities.active}))::int`,
        archived: sql<number>`(count(*) filter (where not ${volunteerOpportunities.active}))::int`,
      })
      .from(volunteerOpportunities),
  ]);
  return {
    approvedHours: allTime.hours,
    schoolYear,
    approvedHoursThisYear: thisYear.hours,
    members: allTime.members,
    activeListings: Number(listings?.active ?? 0),
    archivedListings: Number(listings?.archived ?? 0),
  };
}

/** Pending count for the admin overview / nav badges (null for anyone who can't review). */
export async function getVolunteerAttention(viewer: Viewer, opts: DbOpts = {}): Promise<{ pending: number; pendingHours: number } | null> {
  if (!can(viewer, "volunteer.approve")) return null;
  const counts = await getReviewCounts(viewer, opts);
  return { pending: counts.pending, pendingHours: counts.pendingHours };
}

// ---------------------------------------------------------------------------------------------
// Listings manager (`volunteer.approve`)
// ---------------------------------------------------------------------------------------------

export const LISTING_VIEWS = ["active", "archived", "all"] as const;
export type ListingView = (typeof LISTING_VIEWS)[number];

export function parseListingView(value: unknown): ListingView {
  return typeof value === "string" && (LISTING_VIEWS as readonly string[]).includes(value) ? (value as ListingView) : "active";
}

export type StaffOpportunity = Opportunity & {
  createdByName: string | null;
  editedByName: string | null;
  /** Entries that link to this listing (any status). */
  logCount: number;
  approvedHours: number;
};

const createdByUser = alias(user, "volunteer_listing_creator");
const editedByUser = alias(user, "volunteer_listing_editor");

function staffListingQuery(database: Database) {
  return database
    .select({
      ...opportunityColumns,
      createdByName: createdByUser.name,
      editedByName: editedByUser.name,
      logCount: sql<number>`(select count(*)::int from "volunteer_logs" l where l.opportunity_id = "volunteer_opportunities"."id")`,
      approvedHours: sql<string>`(select coalesce(sum(l.hours), 0) from "volunteer_logs" l where l.opportunity_id = "volunteer_opportunities"."id" and l.status = 'approved')`,
    })
    .from(volunteerOpportunities)
    .leftJoin(createdByUser, eq(createdByUser.id, volunteerOpportunities.createdBy))
    .leftJoin(editedByUser, eq(editedByUser.id, volunteerOpportunities.editedBy));
}

type StaffListingRow = Opportunity & { createdByName: string | null; editedByName: string | null; logCount: number; approvedHours: string };

function toStaffOpportunity(row: StaffListingRow): StaffOpportunity {
  return { ...row, logCount: Number(row.logCount), approvedHours: roundHours(Number(row.approvedHours)) };
}

export async function listOpportunitiesForStaff(
  viewer: Viewer,
  filters: { view?: ListingView } = {},
  opts: DbOpts = {},
): Promise<{ items: StaffOpportunity[]; counts: Record<ListingView, number> }> {
  assertApprover(viewer);
  const database = opts.db ?? defaultDb;
  const view = filters.view ?? "active";
  const where = view === "all" ? undefined : eq(volunteerOpportunities.active, view === "active");
  const [rows, [tally]] = await Promise.all([
    staffListingQuery(database).where(where).orderBy(...listingOrder),
    database
      .select({
        active: sql<number>`(count(*) filter (where ${volunteerOpportunities.active}))::int`,
        archived: sql<number>`(count(*) filter (where not ${volunteerOpportunities.active}))::int`,
      })
      .from(volunteerOpportunities),
  ]);
  const active = Number(tally?.active ?? 0);
  const archived = Number(tally?.archived ?? 0);
  return { items: rows.map(toStaffOpportunity), counts: { active, archived, all: active + archived } };
}

export async function getOpportunityForStaff(viewer: Viewer, id: string, opts: DbOpts = {}): Promise<StaffOpportunity | null> {
  assertApprover(viewer);
  if (!isOpportunityId(id)) return null;
  const [row] = await staffListingQuery(opts.db ?? defaultDb).where(eq(volunteerOpportunities.id, id)).limit(1);
  return row ? toStaffOpportunity(row) : null;
}

/** Served-on bounds for the log form's date picker (club days). */
export function logDateBounds(now: Date = new Date()): { today: string; earliest: string } {
  const today = clubDayKey(now);
  return { today, earliest: addDays(today, -VOLUNTEER_LIMITS.maxLogAgeDays) };
}
