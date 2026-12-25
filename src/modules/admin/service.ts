/**
 * Admin console domain helpers — pure and client-safe (no server imports). Search-param parsing,
 * labels, invite-link helpers and human-readable audit descriptions. Unit tested in
 * `__tests__/service.test.ts`.
 */
import { ROLE_LABELS, ROLES, type ConsentStatus, type Role } from "@/lib/auth/types";
import { CONTENT_STATUSES, type ContentStatus } from "@/lib/moderation/types";
import type { Tone } from "@/lib/tones";

export type SearchParams = Record<string, string | string[] | undefined>;

export function firstParam(params: SearchParams, key: string): string | undefined {
  const value = params[key];
  const first = Array.isArray(value) ? value[0] : value;
  return first === undefined ? undefined : first.trim();
}

function oneOf<T extends string>(value: string | undefined, options: readonly T[]): T | undefined {
  return value !== undefined && (options as readonly string[]).includes(value) ? (value as T) : undefined;
}

export function parsePage(value: string | undefined): number {
  const page = Number.parseInt(value ?? "", 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1;
}

// ---------------------------------------------------------------------------------------------
// Roles & consent
// ---------------------------------------------------------------------------------------------

/** Roles an invite may grant (mirrors `INVITE_ROLES` in `@/lib/auth/admin`, which re-validates). */
export const INVITE_ROLE_OPTIONS = ["member", "leader", "alumni", "guest"] as const satisfies readonly Role[];
export type InviteRoleOption = (typeof INVITE_ROLE_OPTIONS)[number];

/** Order roles are offered in the "Change role" dialog. */
export const ROLE_ORDER: readonly Role[] = ["member", "leader", "alumni", "guest", "admin"];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  member: "Joins classes and events, learns, writes, and posts (with moderation).",
  leader: "Everything a member does, plus teaching classes, posting announcements to members, planning events, moderating, and running meetings.",
  alumni: "The same as a member, for students who have graduated.",
  guest: "For parents and guest speakers: reads, learns, and practices. Can't join classes, sign up, post, or earn rewards.",
  admin: "Advisor access: members, invites, settings, and the audit log. Give this to trusted adults only.",
};

export const CONSENT_STATUSES = ["pending", "granted", "not_required"] as const satisfies readonly ConsentStatus[];

export const CONSENT_LABELS: Record<ConsentStatus, string> = {
  pending: "Waiting for parent",
  granted: "Parent confirmed",
  not_required: "Not needed",
};

// ---------------------------------------------------------------------------------------------
// Members filters (/admin/users)
// ---------------------------------------------------------------------------------------------

export const MEMBER_SORTS = ["newest", "oldest", "name"] as const;
export type MemberSort = (typeof MEMBER_SORTS)[number];
export const MEMBER_STATUSES = ["active", "paused"] as const;
export type MemberStatusFilter = (typeof MEMBER_STATUSES)[number];
export const MEMBER_PAGE_SIZE = 25;

export type MemberFilters = {
  q: string;
  role?: Role;
  consent?: ConsentStatus;
  status?: MemberStatusFilter;
  sort: MemberSort;
  page: number;
};

export function parseMemberFilters(params: SearchParams): MemberFilters {
  return {
    q: (firstParam(params, "q") ?? "").slice(0, 60),
    role: oneOf(firstParam(params, "role"), ROLES),
    consent: oneOf(firstParam(params, "consent"), CONSENT_STATUSES),
    status: oneOf(firstParam(params, "status"), MEMBER_STATUSES),
    sort: oneOf(firstParam(params, "sort"), MEMBER_SORTS) ?? "newest",
    page: parsePage(firstParam(params, "page")),
  };
}

/** Query params that reproduce the filters (defaults omitted, page excluded, search trimmed). */
export function memberFilterQuery(filters: MemberFilters): Record<string, string | undefined> {
  return {
    q: filters.q.trim().slice(0, 60) || undefined,
    role: filters.role,
    consent: filters.consent,
    status: filters.status,
    sort: filters.sort === "newest" ? undefined : filters.sort,
  };
}

export function hasMemberFilters(filters: MemberFilters): boolean {
  return Boolean(filters.q || filters.role || filters.consent || filters.status);
}

export function toQueryString(query: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// ---------------------------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------------------------

/** "CIVIC-7KQ2-M9XP" → "CIVIC-7KQ2-••••" (for lists and the audit log — shoulder-surfing safe). */
export function maskInviteCode(code: string): string {
  const match = /^(CIVIC-[A-Z0-9]{4})-[A-Z0-9]{4}$/.exec(code);
  if (match) return `${match[1]}-••••`;
  if (code.length <= 4) return "••••";
  return `${code.slice(0, 4)}${"•".repeat(Math.min(code.length - 4, 8))}`;
}

/** The sign-up link for a code — the only URL an invite code may ever appear in. */
export function signupPath(code: string): string {
  return `/signup?code=${encodeURIComponent(code)}`;
}

export function signupUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}${signupPath(code)}`;
}

export function usesLabel(uses: number, maxUses: number): string {
  if (maxUses === 1) return uses >= 1 ? "Used" : "Single use";
  return `${Math.min(uses, maxUses)} of ${maxUses} used`;
}

/** Whole days from `now` until `date` (rounded up; negative when past). */
export function daysUntil(date: Date, now: Date = new Date()): number {
  return Math.ceil((date.getTime() - now.getTime()) / 86_400_000);
}

export function expiryLabel(expiresAt: Date | null, now: Date = new Date()): string {
  if (!expiresAt) return "Never expires";
  const days = daysUntil(expiresAt, now);
  if (expiresAt.getTime() <= now.getTime()) return "Expired";
  if (days <= 1) return "Expires within a day";
  return `Expires in ${days} days`;
}

export const INVITE_EXPIRY_OPTIONS = [
  { value: "7", label: "1 week" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "180", label: "6 months" },
  { value: "never", label: "Never" },
] as const;

/** What `createInviteAction` returns: shown once in the "invite ready" panel. */
export type CreatedInvite = {
  id: string;
  code: string;
  url: string;
  role: InviteRoleOption;
  maxUses: number;
  expiresAt: string | null;
};

export const INVITE_LIST_VIEWS = ["active", "all"] as const;
export type InviteListView = (typeof INVITE_LIST_VIEWS)[number];

export function parseInviteView(params: SearchParams): InviteListView {
  return oneOf(firstParam(params, "show"), INVITE_LIST_VIEWS) ?? "active";
}

/** Printable card sheets: 1 large card, 4 per page (2×2) or 8 per page (2×4, compact). */
export const CARD_COPIES = [1, 4, 8] as const;
export type CardCopies = (typeof CARD_COPIES)[number];

export function parseCardCopies(params: SearchParams): CardCopies {
  const value = Number(firstParam(params, "copies"));
  return (CARD_COPIES as readonly number[]).includes(value) ? (value as CardCopies) : 1;
}

// ---------------------------------------------------------------------------------------------
// Moderation & reports filters
// ---------------------------------------------------------------------------------------------

const SOURCE_TYPE = /^[a-z][a-z0-9_]{1,39}$/;

export function parseSourceType(params: SearchParams): string | undefined {
  const type = firstParam(params, "type");
  return type && SOURCE_TYPE.test(type) ? type : undefined;
}

export const REPORT_FILTERS = ["open", "resolved", "dismissed", "all"] as const;
export type ReportFilter = (typeof REPORT_FILTERS)[number];

export function parseReportFilter(params: SearchParams): ReportFilter {
  return oneOf(firstParam(params, "status"), REPORT_FILTERS) ?? "open";
}

/** "forum_post" → "forum post". */
export function humanizeType(type: string): string {
  return type.replace(/[_.-]+/g, " ").trim();
}

export const MODERATION_VERBS: Record<ContentStatus, string> = {
  published: "Approved",
  hidden: "Hid",
  rejected: "Rejected",
  pending: "Sent back to the queue",
};

// ---------------------------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------------------------

export const AUDIT_PAGE_SIZE = 30;

export type AuditFilters = {
  action?: string;
  actorId?: string;
  targetType?: string;
  targetId?: string;
  before?: Date;
};

const AUDIT_ACTION = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const ID_LIKE = /^[A-Za-z0-9_-]{1,100}$/;

export function parseAuditFilters(params: SearchParams): AuditFilters {
  const action = firstParam(params, "action");
  const actorId = firstParam(params, "actor");
  const targetType = firstParam(params, "targetType");
  const targetId = firstParam(params, "targetId");
  const beforeRaw = firstParam(params, "before");
  const before = beforeRaw ? new Date(beforeRaw) : undefined;
  return {
    action: action && action.length <= 64 && AUDIT_ACTION.test(action) ? action : undefined,
    actorId: actorId && ID_LIKE.test(actorId) ? actorId : undefined,
    targetType: targetType && SOURCE_TYPE.test(targetType) ? targetType : undefined,
    targetId: targetType && targetId && ID_LIKE.test(targetId) ? targetId : undefined,
    before: before && !Number.isNaN(before.getTime()) ? before : undefined,
  };
}

export function auditFilterQuery(filters: AuditFilters): Record<string, string | undefined> {
  return { action: filters.action, actor: filters.actorId, targetType: filters.targetType, targetId: filters.targetId };
}

const CORE_ACTION_GROUPS: { label: string; options: { value: string; label: string }[] }[] = [
  {
    label: "Members",
    options: [
      { value: "user.role_changed", label: "Role changes" },
      { value: "user.consent_changed", label: "Parent consent" },
      { value: "user.password_reset", label: "Password resets" },
      { value: "user.banned", label: "Accounts paused" },
      { value: "user.unbanned", label: "Accounts unpaused" },
      { value: "user.profile_updated", label: "Profile fixes" },
      { value: "user.deleted", label: "Accounts deleted" },
      { value: "economy.granted", label: "Rewards granted" },
    ],
  },
  {
    label: "Invites",
    options: [
      { value: "invite.created", label: "Invites created" },
      { value: "invite.revoked", label: "Invites revoked" },
    ],
  },
  {
    label: "Moderation",
    options: [
      { value: "content.status_changed", label: "Content approved / hidden / rejected" },
      { value: "report.resolved", label: "Reports resolved" },
      { value: "report.dismissed", label: "Reports dismissed" },
    ],
  },
  {
    label: "Club",
    options: [
      { value: "settings.updated", label: "Settings changed" },
      { value: "auth.signed_up", label: "New sign-ups" },
      { value: "auth.password_changed", label: "Password changes" },
    ],
  },
];

/** Readable summaries for module actions. Also offered as audit filters, grouped by module. */
const MODULE_ACTION_GROUPS: { label: string; actions: Record<string, string> }[] = [
  {
    label: "Classes",
    actions: {
      "class.created": "Created a class",
      "class.published": "Opened a class",
      "class.archived": "Archived a class",
      "class.reopened": "Reopened a class",
      "class.deleted": "Deleted a class",
      "class.details_updated": "Updated a class's details",
      "class.code_changed": "Changed a class code",
      "class.joined": "Joined a class",
      "class.left": "Left a class",
      "class.student_added": "Added a student to a class",
      "class.student_removed": "Removed a student from a class",
      "class.teacher_added": "Added a teacher to a class",
      "class.teacher_removed": "Removed a teacher from a class",
      "class.update_posted": "Posted a class update",
      "class.update_edited": "Edited a class update",
      "class.update_pinned": "Pinned a class update",
      "class.update_unpinned": "Unpinned a class update",
      "class.update_deleted": "Deleted a class update",
      "class.sessions_added": "Added class sessions",
      "class.session_updated": "Changed a class session",
      "class.session_plan_updated": "Updated a session plan",
      "class.session_recap_updated": "Updated a session recap",
      "class.session_cancelled": "Cancelled a class session",
      "class.session_restored": "Restored a class session",
      "class.session_deleted": "Deleted a class session",
      "class.attendance_marked": "Marked class attendance",
      "class.attendance_marked_all": "Marked everyone present in class",
      "class.attendance_cleared": "Cleared a class attendance mark",
      "class.assignment_created": "Created an assignment",
      "class.assignment_updated": "Edited an assignment",
      "class.assignment_published": "Published an assignment",
      "class.assignment_closed": "Closed an assignment",
      "class.assignment_reopened": "Reopened an assignment",
      "class.assignment_deleted": "Deleted an assignment",
      "class.work_turned_in": "Turned in an assignment",
      "class.work_taken_back": "Took an assignment back",
      "class.work_graded": "Graded an assignment (not returned yet)",
      "class.work_returned": "Returned a graded assignment",
      "class.work_updated": "Updated a returned grade",
      "class.gradebook_exported": "Exported a gradebook",
      "class.material_added": "Added class material",
      "class.material_updated": "Edited class material",
      "class.material_moved": "Reordered class material",
      "class.material_deleted": "Deleted class material",
    },
  },
  {
    label: "Courses",
    actions: {
      "learn.course_created": "Created a course",
      "learn.course_updated": "Edited a course",
      "learn.course_published": "Published a course",
      "learn.course_unpublished": "Unpublished a course",
      "learn.course_listed": "Put a course on the public website",
      "learn.course_unlisted": "Took a course off the public website",
      "learn.lesson_created": "Created a lesson",
      "learn.lesson_updated": "Edited a lesson",
      "learn.lesson_published": "Published a lesson",
      "learn.lesson_unpublished": "Unpublished a lesson",
      "practice.quiz_created": "Created a quiz",
      "practice.quiz_updated": "Edited a quiz",
    },
  },
  {
    label: "Announcements",
    actions: {
      "announcement.drafted": "Drafted an announcement",
      "announcement.scheduled": "Scheduled an announcement",
      "announcement.unscheduled": "Took an announcement off the schedule",
      "announcement.published": "Published an announcement",
      "announcement.edited": "Edited a published announcement",
      "announcement.notified": "Sent the notification for a scheduled announcement",
      "announcement.pinned": "Pinned an announcement",
      "announcement.unpinned": "Unpinned an announcement",
      "announcement.archived": "Took an announcement down",
      "announcement.restored": "Restored an announcement",
      "announcement.deleted": "Deleted an announcement",
      "announcement.banner_shown": "Showed an announcement as the site banner",
      "announcement.banner_removed": "Took an announcement's site banner down",
    },
  },
  {
    label: "Events",
    actions: {
      "event.created": "Created an event",
      "event.updated": "Changed an event",
      "event.published": "Published an event",
      "event.cancelled": "Cancelled an event",
      "event.restored": "Restored a cancelled event",
      "event.duplicated": "Copied an event",
      "event.deleted": "Deleted an event",
      "event.spot_given": "Gave someone on the waitlist a spot",
      "event.signup_removed": "Removed an event sign-up",
      "event.signups_exported": "Exported event sign-ups",
      "event.role_added": "Added a helper role",
      "event.role_updated": "Changed a helper role",
      "event.role_removed": "Removed a helper role",
      "event.helper_assigned": "Assigned an event helper",
      "event.helper_removed": "Removed an event helper",
      "event.check_in_opened": "Opened event check-in",
      "event.check_in_closed": "Closed event check-in",
      "event.attendance_marked": "Marked event attendance",
      "event.attendance_removed": "Removed an event attendance mark",
      "event.reminder_sent": "Sent an event reminder",
      "event.recap_saved": "Saved an event recap",
      "event.idea_declined": "Declined an event idea",
      "event.idea_reopened": "Reopened an event idea",
      "event.idea_deleted": "Deleted an event idea",
    },
  },
  {
    label: "Resources",
    actions: {
      "resource.created": "Added a library resource",
      "resource.updated": "Edited a library resource",
      "resource.deleted": "Deleted a library resource",
      "resource.featured": "Made a resource a staff pick",
      "resource.unfeatured": "Removed a staff pick",
      "resource.checked": "Checked that a resource still works",
      "resource.collection_created": "Created a resource collection",
      "resource.collection_updated": "Edited a resource collection",
      "resource.collection_published": "Published a resource collection",
      "resource.collection_unpublished": "Unpublished a resource collection",
      "resource.collection_items_changed": "Changed what's in a resource collection",
      "resource.collections_reordered": "Reordered the resource collections",
      "resource.collection_deleted": "Deleted a resource collection",
    },
  },
  {
    label: "Writing Lab",
    actions: {
      "writing.shared": "Shared a draft for feedback",
      "writing.taken_back": "Took a shared draft back",
      "writing.draft_deleted": "Deleted a draft",
      "writing.review_sent": "Gave feedback on a draft",
      "writing.review_edited": "Edited feedback on a draft",
      "writing.review_deleted": "Deleted feedback on a draft",
      "writing.sent_to_blog": "Sent a draft to Blog Studio",
    },
  },
  {
    label: "Meetings",
    actions: {
      "meeting.created": "Added a special meeting",
      "meeting.details_updated": "Updated a meeting's details",
      "meeting.agenda_updated": "Updated a meeting agenda",
      "meeting.minutes_updated": "Posted meeting minutes",
      "meeting.cancelled": "Cancelled a meeting",
      "meeting.restored": "Restored a cancelled meeting",
      "meeting.deleted": "Deleted a special meeting",
      "meeting.check_in_opened": "Opened meeting check-in",
      "meeting.check_in_closed": "Closed meeting check-in",
      "meeting.attendance_marked": "Marked a member present",
      "meeting.attendance_removed": "Marked a member absent",
      "meeting.attendance_exported": "Exported an attendance list",
      "meeting.reminder_sent": "Sent a meeting reminder",
    },
  },
  {
    label: "Forum & Q&A",
    actions: {
      "forum.thread_pinned": "Pinned a forum discussion",
      "forum.thread_unpinned": "Unpinned a forum discussion",
      "forum.thread_locked": "Locked a forum discussion",
      "forum.thread_unlocked": "Unlocked a forum discussion",
      "forum.thread_deleted": "Deleted a forum discussion",
      "forum.post_deleted": "Deleted a forum reply",
      "qa.question_deleted": "Deleted a question",
      "qa.question_removed": "Removed a question (its answers stay)",
      "qa.answer_deleted": "Deleted an answer",
      "qa.answer_accepted": "Accepted an answer",
      "qa.answer_unaccepted": "Unaccepted an answer",
    },
  },
  {
    label: "Blog",
    actions: {
      "blog.published": "Published a blog post",
      "blog.unpublished": "Unpublished a blog post",
      "blog.changes_requested": "Asked for changes to a blog post",
      "blog.declined": "Declined a blog post",
      "blog.edited": "Edited a published blog post",
      "blog.takedown_requested": "Asked to take down a blog post",
    },
  },
  {
    label: "Volunteer",
    actions: {
      "volunteer.log_approved": "Approved volunteer hours",
      "volunteer.log_rejected": "Didn't approve volunteer hours",
      "volunteer.opportunity_created": "Added a volunteer opportunity",
      "volunteer.opportunity_updated": "Edited a volunteer opportunity",
      "volunteer.opportunity_archived": "Archived a volunteer opportunity",
      "volunteer.opportunity_restored": "Restored a volunteer opportunity",
    },
  },
  {
    label: "Feedback",
    actions: {
      "feedback.replied": "Replied to member feedback",
      "feedback.note_added": "Added an internal note to feedback",
      "feedback.status_changed": "Changed a feedback status",
      "feedback.reply_hidden": "Hid a feedback reply from the member",
      "feedback.reply_restored": "Restored a feedback reply",
      "feedback.deleted": "Deleted member feedback",
      "feedback.update_drafted": "Drafted a site update",
      "feedback.update_edited": "Edited a site update",
      "feedback.update_published": "Published a site update",
      "feedback.update_unpublished": "Unpublished a site update",
      "feedback.update_deleted": "Deleted a site update",
    },
  },
  { label: "Reports", actions: { "insights.report_exported": "Downloaded the member report" } },
];

const MODULE_ACTION_SUMMARIES: Record<string, string> = Object.assign({}, ...MODULE_ACTION_GROUPS.map((group) => group.actions));

export const AUDIT_ACTION_GROUPS: { label: string; options: { value: string; label: string }[] }[] = [
  ...CORE_ACTION_GROUPS,
  ...MODULE_ACTION_GROUPS.map((group) => ({
    label: group.label,
    options: Object.entries(group.actions).map(([value, label]) => ({ value, label })),
  })),
];

export function auditActionLabel(action: string): string {
  for (const group of AUDIT_ACTION_GROUPS) {
    const option = group.options.find((o) => o.value === action);
    if (option) return option.label;
  }
  return humanizeAction(action);
}

/** "meeting.attendance_updated" → "Meeting: attendance updated". */
export function humanizeAction(action: string): string {
  const [head, ...rest] = action.split(".");
  const subject = head === "qa" ? "Q&A" : humanizeType(head ?? action);
  const verb = humanizeType(rest.join(" "));
  const cap = subject.charAt(0).toUpperCase() + subject.slice(1);
  return verb ? `${cap}: ${verb}` : cap;
}

export type AuditCategory = "members" | "invites" | "moderation" | "reports" | "settings" | "accounts" | "other";

export const AUDIT_CATEGORY_TONES: Record<AuditCategory, Tone> = {
  members: "grape",
  invites: "sun",
  moderation: "teal",
  reports: "coral",
  settings: "ink",
  accounts: "sky",
  other: "ink",
};

export type AuditLike = {
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown> | null;
};

export type AuditDescribeContext = {
  /** Moderation source labels by type, e.g. `{ forum_post: "Forum replies" }`. */
  sourceLabels?: Record<string, string>;
  /** Current names of target users (the audit meta may predate a rename, or lack a username). */
  users?: Record<string, { username: string; displayName: string }>;
};

export type AuditDescription = {
  summary: string;
  /** Optional second line (reason, note, announcement text…). */
  detail?: string;
  category: AuditCategory;
};

const SETTING_SWITCHES: Record<string, { on: string; off: string }> = {
  premoderation: { on: "Turned pre-moderation on", off: "Turned pre-moderation off" },
  leaderboardsEnabled: { on: "Turned leaderboards on", off: "Turned leaderboards off" },
  registrationOpen: { on: "Opened sign-ups", off: "Paused sign-ups" },
};

const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);
const num = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
const roleLabel = (value: unknown): string => (typeof value === "string" && value in ROLE_LABELS ? ROLE_LABELS[value as Role] : "another role");
const isStatus = (value: unknown): value is ContentStatus => typeof value === "string" && (CONTENT_STATUSES as readonly string[]).includes(value);
const quote = (text: string, max = 140) => `“${text.length > max ? `${text.slice(0, max - 1)}…` : text}”`;

/** Who did something, when there is no account (anymore) that did it. */
export function actorWithoutAccount(entry: Pick<AuditLike, "action" | "meta">): string {
  if (entry.action.startsWith("seed.")) return "System";
  return entry.meta?.by === "agent" ? "AI dev assistant" : "A deleted account";
}

/**
 * One readable sentence for an audit entry, e.g. "Changed @maya's role from Member to Student
 * Leader". Invite codes are always masked. Unknown actions get a humanized fallback.
 */
export function describeAuditEntry(entry: AuditLike, ctx: AuditDescribeContext = {}): AuditDescription {
  const meta = entry.meta ?? {};
  const known = entry.targetType === "user" && entry.targetId ? ctx.users?.[entry.targetId] : undefined;
  const username = known?.username ?? str(meta.username);
  const who = username ? `@${username}` : "a member";
  const note = str(meta.note);

  switch (entry.action) {
    case "user.role_changed":
      return { category: "members", summary: `Changed ${who}'s role from ${roleLabel(meta.from)} to ${roleLabel(meta.to)}` };
    case "user.consent_changed": {
      const summary =
        meta.to === "granted"
          ? `Confirmed parent consent for ${who}`
          : meta.to === "pending"
            ? `Set ${who}'s parent consent back to “waiting”`
            : `Marked parent consent as not needed for ${who}`;
      return { category: "members", summary };
    }
    case "user.profile_updated": {
      const changes: string[] = [];
      if (str(meta.name)) changes.push(`display name → ${quote(str(meta.name)!, 40)}`);
      if ("grade" in meta) changes.push(`grade → ${num(meta.grade) ?? "none"}`);
      if (str(meta.ageBand)) changes.push(`age group → ${meta.ageBand === "under13" ? "under 13" : meta.ageBand === "adult" ? "adult" : "13+"}`);
      return { category: "members", summary: `Updated ${who}'s profile`, detail: changes.join(" · ") || undefined };
    }
    case "user.password_reset":
      return { category: "members", summary: `Reset ${who}'s password`, detail: "A temporary password was issued; they choose a new one at next sign-in." };
    case "user.banned": {
      const days = num(meta.expiresInDays);
      return {
        category: "members",
        summary: days ? `Paused ${who}'s account for ${days} day${days === 1 ? "" : "s"}` : `Paused ${who}'s account`,
        detail: str(meta.reason) ? `Reason: ${quote(str(meta.reason)!)}` : undefined,
      };
    }
    case "user.unbanned":
      return { category: "members", summary: `Unpaused ${who}'s account` };
    case "user.deleted": {
      const name = str(meta.displayName);
      return { category: "members", summary: `Deleted the account of ${name ? `${name} (${who})` : who}` };
    }
    case "economy.granted": {
      const parts = [num(meta.xp) ? `${num(meta.xp)} XP` : null, num(meta.coins) ? `${num(meta.coins)} coins` : null].filter(Boolean);
      return {
        category: "members",
        summary: `Granted ${parts.length ? parts.join(" and ") : "a reward"} to ${who}`,
        detail: note ? `Note: ${quote(note)}` : undefined,
      };
    }
    case "invite.created": {
      const code = str(meta.code);
      const maxUses = num(meta.maxUses);
      const days = num(meta.expiresInDays);
      const bits = [
        maxUses ? `${maxUses} use${maxUses === 1 ? "" : "s"}` : null,
        days ? `expires in ${days} day${days === 1 ? "" : "s"}` : "never expires",
      ].filter(Boolean);
      return {
        category: "invites",
        summary: `Created a ${roleLabel(meta.role)} invite${code ? ` ${maskInviteCode(code)}` : ""}`,
        detail: bits.join(" · "),
      };
    }
    case "invite.revoked": {
      const code = str(meta.code);
      return { category: "invites", summary: `Revoked invite${code ? ` ${maskInviteCode(code)}` : ""}` };
    }
    case "content.status_changed": {
      const to = isStatus(meta.to) ? meta.to : undefined;
      const type = entry.targetType ?? "content";
      const label = ctx.sourceLabels?.[type];
      const thing = label ? `an item in ${label}` : `a ${humanizeType(type)}`;
      return {
        category: "moderation",
        summary: to ? `${MODERATION_VERBS[to]} ${thing}` : `Changed the status of ${thing}`,
        detail: note ? `Note: ${quote(note)}` : undefined,
      };
    }
    case "report.resolved":
    case "report.dismissed": {
      const verb = entry.action === "report.resolved" ? "Resolved" : "Dismissed";
      const status = isStatus(meta.contentStatus) ? meta.contentStatus : undefined;
      const outcome: Record<ContentStatus, string> = {
        hidden: " and hid the content",
        rejected: " and rejected the content",
        published: " and kept the content up",
        pending: " and sent the content back to the queue",
      };
      return { category: "reports", summary: `${verb} a report${status ? outcome[status] : ""}`, detail: note ? `Note: ${quote(note)}` : undefined };
    }
    case "settings.updated": {
      const key = entry.targetId ?? "";
      const value = meta.value;
      const toggle = SETTING_SWITCHES[key];
      if (toggle && typeof value === "boolean") return { category: "settings", summary: value ? toggle.on : toggle.off };
      if (key === "announcement") {
        const text = value && typeof value === "object" ? str((value as Record<string, unknown>).text) : undefined;
        return text
          ? { category: "settings", summary: "Updated the site banner", detail: quote(text) }
          : { category: "settings", summary: "Took the site banner down" };
      }
      return { category: "settings", summary: `Changed the “${humanizeType(key) || "site"}” setting` };
    }
    case "auth.signed_up": {
      const pending = meta.consentStatus === "pending";
      return {
        category: "accounts",
        summary: `Joined with an invite code as ${roleLabel(meta.role)}`,
        detail: pending ? "Under 13 — waiting for parent consent before posting." : undefined,
      };
    }
    case "auth.password_changed":
      return { category: "accounts", summary: "Changed their password" };
    case "seed.admin_created":
      return { category: "accounts", summary: `Created the advisor account${username ? ` (@${username})` : ""} during setup` };
    default: {
      const feedbackNumber = entry.action.startsWith("feedback.") ? num(meta.number) : undefined;
      const details = [
        feedbackNumber ? `Feedback #${feedbackNumber}` : null,
        str(meta.class) ? quote(str(meta.class)!, 60) : null,
        str(meta.title) ? quote(str(meta.title)!, 80) : null,
        username ? `@${username}` : null,
        note ? `Note: ${quote(note)}` : null,
      ].filter(Boolean);
      return {
        category: "other",
        summary: MODULE_ACTION_SUMMARIES[entry.action] ?? humanizeAction(entry.action),
        detail: details.join(" · ") || undefined,
      };
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Overview helpers
// ---------------------------------------------------------------------------------------------

export function greetingFor(hour: number): string {
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Calendar days between two club day keys ("2027-01-05"). */
export function dayKeyDiff(fromKey: string, toKey: string): number {
  const toUtc = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(toKey) - toUtc(fromKey)) / 86_400_000);
}

export function countdownLabel(days: number): string {
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 60) return `In ${days} days`;
  return `In about ${Math.round(days / 30)} months`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
