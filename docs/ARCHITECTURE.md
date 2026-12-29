# Civic Voices — Architecture

Civic Voices is the web platform for the Civic Voices student club (grades 6–11) at BASIS Independent
Bellevue. It combines a public website (courses, events, news, blog) with a members-only area for classes, self-paced
learning, sharing, community and club operations; games are planned. Many members are minors (some under 13), so
**safety and privacy rules below are requirements**.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16.4 App Router (Turbopack), React 19.3, TypeScript 5.9. **`cacheComponents` is OFF** (classic dynamic rendering). `output: "standalone"`. |
| UI | Tailwind CSS v4 (CSS-first tokens in `src/app/globals.css`), shadcn/ui (`radix-vega`, every component already in `src/components/ui`), lucide-react icons, `motion` for animation, `sonner` toasts, `next-themes` dark mode |
| Data | PostgreSQL 17 via Drizzle ORM 0.45 (`pg` driver). Tests use in-memory PGlite. |
| Auth | Better Auth 1.7 (username + admin plugins). Invite-code sign-up only. |
| Tests | Vitest 5 (unit + PGlite DB tests), Playwright 1.65 (e2e) |
| Hosting | Azure Container Apps + Azure Database for PostgreSQL Flexible Server; image on GHCR; GitHub Actions with OIDC |

## Directory layout

```
src/
  app/
    (site)/            public pages: club info, courses, events, news, blog, certificate check, user guide  (layout: SiteHeader/SiteFooter)
    (auth)/            /login, /signup, /change-password            (layout: centered card)
    (app)/             members-only area; layout calls requireUser() (layout: AppShell with sidebar)
    admin/             admin console; layout calls requireRole("admin","leader")
    api/               route handlers (auth, health, search, live polling, AI agent API under api/agent)
    manifest.ts        web app manifest (installable; icons in public/icons)
  components/
    ui/                shadcn/ui primitives (do not edit casually)
    shared/            app-wide building blocks (PageHeader, EmptyState, UserAvatar, Markdown, ...)
    site/ app/ admin/  shell components (headers, sidebars, footers)
  config/club.ts       club facts + meeting schedule (single source of truth)
  db/
    index.ts           `db` client (pg Pool) — server only
    schema/index.ts    re-exports auth + core + every module schema
    schema/auth.ts     Better Auth tables (user/session/account/verification)
    schema/core.ts     shared tables (stats, ledger, badges, inventory, notifications, reports, audit, settings, invites, rate limits)
  lib/                 shared server services (auth, economy, badges, items, notifications, moderation, audit, settings, rate-limit, time, codes)
  modules/
    registry.ts        LIVE_MODULES (what every menu may show) + navigation metadata (members + admin nav)
    seeds.ts           runs every module's seed()
    moderation-sources.ts  collects every module's moderation sources
    search/sources.ts      collects every module's search sources (site search)
    calendar/sources.ts    collects every module's calendar sources (members' calendar, "Your week")
    <module>/          one folder per feature module (see "Module contract")
  test/                test helpers (setupTestDb, factories)
content/               static content files (prompts, etc.) if a module prefers files over DB seeds
drizzle/               generated SQL migrations (integration step only)
scripts/               migrate, seed, db-sync, typecheck lock, asset scripts
public/emoji/3d/       Microsoft Fluent Emoji 3D PNGs (MIT) used for game & playful art
```

## Roles & permissions

Roles (`src/lib/auth/types.ts`): `admin` (advisor/site owner), `leader` (student leaders), `member` (students),
`alumni` (graduated members), `guest` (read-only adults such as parents or guest speakers).

Use `can(user, permission)` from `@/lib/auth/permissions` — never hard-code role lists in modules.
Every Server Action and Route Handler must authorize itself (`requireUser()`, `requireRole()`, `can()`);
UI checks are cosmetic only.

| Permission | admin | leader | member | alumni | guest |
| --- | --- | --- | --- | --- | --- |
| `content.post` (forum, Q&A, yearbook, writing, comments) | ✓ | ✓ | ✓ | ✓ | – |
| `content.moderate` (approve/hide/reject, see reports) | ✓ | ✓ | – | – | – |
| `blog.write` (draft posts) | ✓ | ✓ | ✓ | ✓ | – |
| `blog.publish` | ✓ | ✓ | – | – | – |
| `meetings.manage` (create/edit, agendas, minutes, attendance) | ✓ | ✓ | – | – | – |
| `live.host` | ✓ | ✓ | – | – | – |
| `courses.manage`, `quizzes.manage` | ✓ | ✓ | – | – | – |
| `volunteer.approve` | ✓ | – | – | – | – |
| `classes.manage` (create classes, run the ones you teach) | ✓ | ✓ | – | – | – |
| `classes.manage_all` (run every class, see all grades) | ✓ | – | – | – | – |
| `events.manage` (events, sign-ups, check-in, recaps) | ✓ | ✓ | – | – | – |
| `announcements.publish` (to members or leaders) | ✓ | ✓ | – | – | – |
| `announcements.publish_public` (public news and public events) | ✓ | – | – | – | – |
| `resources.manage` (club picks, featured, collections) | ✓ | ✓ | – | – | – |
| `users.manage`, `invites.manage`, `settings.manage`, `audit.view`, `insights.view` | ✓ | – | – | – | – |
| `games.play`, `learn.use` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `rewards.earn` (XP, coins, badges) | ✓ | ✓ | ✓ | ✓ | – |
| `feedback.submit` (send site feedback, follow up on your own) | ✓ | ✓ | ✓ | ✓ | ✓ |
| `feedback.manage` (feedback inbox, replies, notes, status, updates) | ✓ | – | – | – | – |

Members whose `consentStatus` is `pending` (under 13, parent consent not yet confirmed by the advisor) may read,
learn and play, but `content.post`, `blog.write` and `feedback.submit` are denied until an admin marks consent as granted.

## Safety & privacy requirements (minors)

1. **Invite-only accounts.** Sign-up requires a valid, unexpired invite code. No public registration.
2. **No student email.** Better Auth needs an email, so accounts use the placeholder
   `<uuid>@users.civicvoices.invalid`. Never display, export, or email it.
3. **Display names, not full names.** Show `displayName` and `@username` only. Encourage "First name + last initial".
4. **No direct messages** between users. All discussion happens in moderated, members-only spaces. Site feedback
   (`feedback` module) is a private thread between one member and the club team: every admin can read it, members
   never see each other's feedback, and every team action is audited.
5. **No student uploads** of photos, audio or video. Avatars are generated (`AvatarConfig`: emoji + colors).
6. **Moderation.** All user-generated content (UGC) carries a `status` (`pending | published | hidden | rejected`).
   Use `initialStatusFor(user, text)` when creating content; it applies the word filter, pre-moderation setting,
   and role trust. Authors see their own pending items with an "Awaiting approval" badge; other members see only
   `published`; moderators see everything. Each UGC module exports `moderationSources` so the admin queue can list,
   approve, hide and reject its items. Every UGC item shows a `ReportButton` to everyone but its author; a report keeps a copy of the reported
   words until it is closed, so editing or deleting them doesn't hide them from moderators.
   - **Nobody approves text they haven't read.** Items carry a `version` (`contentVersion()`). An approval is refused
     when the author changed the text after the moderator opened it: `setStatus` compares again (`assertSameVersion`)
     after locking the row, and the action answers with `failFrom(error)`, which also loads the new text.
   - **Only a moderator publishes what isn't published.** After an author's edit use `statusAfterEdit(previous, screened)`:
     hidden, rejected and waiting text goes (or stays) in the queue, however often it is edited. Where people can delete
     their text and write in the same place again (feedback), a deleted item that wasn't approved leaves an empty hidden row.
   - **Student leaders never decide about themselves:** not about what they wrote, not about reports on it, and not about
     feedback on their own work (`subjectId` on the item).
   - Resources shared by members always wait for approval, because a link can lead anywhere.
7. **Private progress.** Quiz scores, course progress, attendance, feedback and volunteer hours are visible only to the
   member and to admins/leaders who need them. Class work, grades and class attendance go to that class's teachers and
   the advisor, never to classmates or other leaders. Writing drafts and lesson notes are private to the student.
   Leaderboards are **opt-in** (`user_stats.leaderboard_opt_in`, default false) and only show opted-in members. Prefer
   cooperative "club goals" over rankings.
8. **Healthy gamification.** XP/coins/badges are encouraging and never punitive. Streaks are weekly and forgiving.
9. **Members-only community.** Forum, Q&A, yearbook, classes, resources, meeting links and minutes require sign-in. Public
   pages only show club info, the schedule, public courses, public events and news (signed by the club), approved blog
   posts and policies. Whatever visitors can read about a public course, event or news post is the advisor's decision
   (`announcements.publish_public`), later changes included. A public event never shows who signed up, and shows its place only when staff chose to. The public
   certificate check confirms a code without a name.
   **No in-app video or chat rooms:** live sessions link to a meeting room the staff member set up; the link is shown only
   to people in the class or signed up, shortly before the start.
10. **Audit.** Admin/moderation actions call `audit()`.
11. Content written for the site must be original, age-appropriate, factual, and in English. Do not invent facts
    about real people. Club facts live in `src/config/club.ts`, the plan of the term in `src/config/term-plan.ts`.
    The public plan never names a guest who hasn't confirmed.
12. **AI access.** The AI dev assistant reads and answers feedback only through `/api/agent/**` (bearer token; the
    server keeps the SHA-256). Responses never include usernames, display names or emails: authors appear as
    `role-xxxxxx` pseudonyms. Its replies are labeled "AI dev assistant", admins can hide them, and its update posts
    stay drafts until an admin publishes. Never sync member feedback to GitHub (the repository is public).

## Shared services (server-only unless noted)

| Import | API (see source for exact types) |
| --- | --- |
| `@/db` | `db` (Drizzle, node-postgres), `type Database` (also matches PGlite test DBs and `tx`) |
| `@/db/schema` | every table (`user`, `userStats`, `ledger`, `userBadges`, `inventory`, `notifications`, `reports`, `auditLog`, `siteSettings`, `invites`, `rateLimits`, module tables…) |
| `@/db/errors` | `isUniqueViolation(err, constraint?)`, `pgErrorCode(err)` |
| `@/lib/auth/session` | `getCurrentUser(): Promise<SessionUser \| null>`, `requireUser(opts?)`, `requireRole(...roles)` |
| `@/lib/auth/permissions` | `can(user, permission)`, `hasRole(user, ...roles)`, `rolesWith(permission)` (client-safe) |
| `@/lib/auth/actions` | `signInAction`, `signUpWithInviteAction`, `signOutAction`, `changePasswordAction` (Server Actions) |
| `@/lib/auth/admin` | admin console services: `listUsers`, `setUserRole`, `setConsentStatus`, `updateUserProfile`, `resetPasswordToTemporary`, `banUser`, `unbanUser`, `deleteUser`, `createInvite`, `revokeInvite`, `listInvites` |
| `@/lib/auth/account-hooks` | `type AccountHook`: what a module does after a change of role or parental consent, a pause or a deletion (free an event spot, take back a scheduled post). Export `accountHook` from `account-hook.ts`, register it in `src/modules/account-hooks.ts` |
| `@/lib/auth/accounts` | `updateOwnProfile(user, { displayName?, avatar? })` (self-service profile edits) |
| `@/lib/actions` | `type ActionResult<T>`, `ok(data)`, `fail(error, fieldErrors?)`, `parseForm(schema, formData)`, `UserFacingError`; for calls from the browser `tryAction(action())`, `keepForm(action)`, `noAnswerMessage(error)` (client-safe) |
| `@/lib/economy` | `award(userId, { xp, coins }, reason, opts?)`, `REWARDS`, `quizCompleteXp()`, `spendCoins(userId, amount, reason, opts?)`, `getStats(userId)`, `getLedger(userId)`, `setLeaderboardOptIn()`, `getXpLeaderboard()`, `levelForXp(xp)` (client-safe copy in `@/lib/levels`) |
| `@/lib/badges` | `awardBadge(userId, badgeId)`, `getUserBadges(userId)`, `hasBadge()`; catalog `BADGES` in `@/lib/badges/catalog` (client-safe) |
| `@/lib/items` | `addItems(userId, itemId, qty)`, `removeItems(userId, itemId, qty)`, `removeManyItems(userId, { id: qty })`, `getInventory(userId)`, `getItemQty()`; catalog `ITEMS` / `getItemDef` in `@/lib/items/catalog` (client-safe; farm/kitchen items live in `src/modules/{farm,kitchen}/items.ts`) |
| `@/lib/notifications` | `notify(userId, n)`, `notifyMany(ids, n)`, `notifyRoles(roles, n)`, `listNotifications`, `getUnreadCount`, `markRead`, `markAllRead` |
| `@/lib/moderation` | `checkText(text)`, `initialStatusFor(user, text)`, `screenContent(user, text)`, `assertCanPost(user)`, `visibleStatuses(user, authorId)`, `visibilityWhere(user, cols)`, `canView()`; types and `statusAfterEdit()` in `@/lib/moderation/types`; `contentVersion()`, `assertSameVersion()`, `failFrom()` in `@/lib/moderation/version`; admin queue/reports in `@/lib/moderation/queue` (`fileReport`, `listQueue`, `setContentStatus`, `listReports`, `resolveReport`; student leaders never see or act on their own content or on reports about themselves/their content, and never see who reported — the advisor handles those) |
| `@/lib/audit` | `audit(actorId, action, { targetType, targetId, meta })`, `listAuditLog(filters)` |
| `@/lib/settings` | `getSettings()`, `getSetting(key)`, `setSetting(key, value, actorId)` — keys: `announcement`, `premoderation`, `leaderboardsEnabled`, `registrationOpen` |
| `@/lib/rate-limit` | `rateLimit(key, { limit, windowSec })` → `{ ok, retryAfterSec, remaining }` (DB-backed, counts every call), `checkRateLimit(key, opts)` (read-only) + `recordRateLimitHit(key, opts)` to count only failures, `rateLimitIp(scope, opts)`, `clientIp()`; sign-in/sign-up abuse limits live in `@/lib/auth/throttle` |
| `@/lib/time` | `CLUB_TZ`, `clubNow()`, `clubDayKey(date)`, `clubWeekKey(date)`, `clubDayStart(date)`, `clubDateTime(day, "16:20")`, `formatClub(date, pattern)`, `nextMeetingFrom(dates, now)`, `weeksBetween()` (client-safe) |
| `@/lib/dates` | day keys and readable dates in club time: `isDateKey`, `addDays`, `formatDay`, `formatTimeRange`, `formatSpan`, `relativeDay`, `dueLabel`, `startsLabel`, `groupByMonthOf`… (client-safe) |
| `@/lib/text` | `limitNesting` (part of `markdownOptions` in `components/shared/markdown-options.ts`, which `<Markdown>` and everything else that parses members' Markdown must use), `plainText`, `readableText` (a post without its Markdown marks, for the moderation queue; addresses behind links stay visible), `excerpt`, `countWords`, `extractHeadings`, `highlightSegments`, `escapeLike` (SQL `LIKE`), `plural`, `parsePage`/`pageCount`/`clampPage`, `slugify`, **`safeHttpsUrl`** (every link people type), `safeAppPath` (in-app paths) (client-safe) |
| `@/lib/codes` | `inviteCode()`, `normalizeInviteCode()`, `shortCode(len)`, `normalizeShortCode()`, `shortCodeHelp(input, from)` (what to say when it can't be a code), `numericPin(len)` (client-safe) |
| `@/lib/csv` | `toCsv(rows)` (escapes formulas), `csvResponse(csv, filename)`. Never export emails |
| `@/lib/reward-text` | `rewardText({ xp, coins })` → "+20 XP", `rewardPhrase()` → "20 XP" inside a sentence; coins only when `SHOW_COINS` is on (client-safe) |
| `@/lib/search/types`, `@/lib/search/match` | site-search contract + SQL helpers (`matchesAll`, `titleRank`, `matchExcerpt`); see `src/modules/search/README.md` |
| `@/lib/search/words` | `meaningfulWords(question)` → what it is about, `wordFinder(term)` → finds a word whatever its ending; used by the search in Help and in the user guide (client-safe) |
| `@/lib/calendar/types` | calendar contract (`CalendarSource`, `CalendarItem`); see `src/modules/calendar/README.md` |

Arcade scores: the Server Action is `submitScoreAction(gameId, result: GameResult)` in
`@/modules/arcade/actions` (validates bounds, rate-limits, awards daily-capped XP, returns
`{ isPersonalBest, best, xpAwarded }`); `@/modules/arcade/scores` (server-only) exposes
`getPersonalBest(userId, gameId)`, `getPersonalBests(userId)`, `getLeaderboard(gameId, limit)` (opt-in users only)
and `getRecentRuns(userId)`; `@/modules/arcade/score-rules` has the client-safe validation. The client
`<GameShell>` component lives in `@/modules/arcade/components/game-shell`.

## Module contract

Each feature module lives in `src/modules/<id>/` and owns the routes listed for it in `src/modules/registry.ts`.

```
src/modules/<id>/
  README.md          scope, routes, tables, actions, decisions
  schema.ts          Drizzle tables — table names prefixed with "<id>_" (e.g. forum_threads)
  queries.ts         server-only reads (Data Access Layer); filter by visibility/ownership here
  actions.ts         "use server" mutations — validate with zod, authorize, rate-limit, revalidatePath
  service.ts         pure domain logic (scoring, growth timers, schedules) — unit tested
  components/        UI (Server Components by default; "use client" only where needed)
  seed.ts            export async function seed(ctx: SeedContext) — idempotent; real content + dev demo data
  moderation.ts      export const moderationSources: ModerationSource[] (UGC modules only)
  search.ts          export const searchSources: SearchSource[] (findable content, same visibility as the pages)
  calendar-source.ts export const calendarSource: CalendarSource (dated things only)
  account-hook.ts    export const accountHook: AccountHook (only when a paused or deleted account must change something)
  __tests__/         *.test.ts(x)
src/app/(app)/<route>/page.tsx  thin route files that compose module components
```

A module becomes visible when its id is in `LIVE_MODULES` (`src/modules/registry.ts`): sidebar, hub, home page, search
palette and achievements all follow it, so unfinished modules never show up as dead ends. Hub widgets are registered in
`src/modules/hub/widgets.tsx`.

Conventions:
- IDs: `text("id").primaryKey().$defaultFn(() => crypto.randomUUID())`. Timestamps: `timestamp("created_at", { withTimezone: true }).defaultNow().notNull()`.
- Column names are snake_case in SQL (`timestamp("created_at")`), camelCase in TypeScript.
- Foreign keys to `user.id`: `onDelete: "cascade"` for what belongs to a person (deleting an account removes its data),
  `onDelete: "set null"` for what someone made for the club, such as classes, courses, quizzes and events.
- Add indexes for foreign keys and common filters.
- Markdown is the only rich-text format. Render with `<Markdown source={...} />` (sanitized, no raw HTML).
- An id that keeps something from being posted twice is made on the server and kept in the form's state (`useState(id)`), because
  the page can render again between a lost answer and the next try.
- Dates are stored in UTC and displayed in `America/Los_Angeles` via `@/lib/time`.
- Call Server Actions from the browser through `useActionForm`, `useServerAction`, `<ConfirmDialog>`, or `tryAction` /
  `keepForm`. A bare `await action()` inside a transition turns a lost connection into the error page, together with
  everything that was typed. The same helpers tell people when their session ended (the proxy answers actions with the
  reason instead of a redirect) or when the page is older than the last release.
- Longer text is never lost by accident. `useActionForm` watches its text areas by itself, other forms use
  `useUnsavedText(form, answer)` or `useUnsavedChanges` (`@/components/shared/unsaved-guard`), and leaving the page asks first. Forms that keep the text
  themselves (autosave, drafts) don't need it. Code that changes pages without a link calls `askBeforeLeaving`.
- What others change shows up without a reload. The frame around the members' pages (bell, banner, menu, numbers) comes from
  `getShell` (`src/modules/hub/shell.ts`), and `KeepFresh` compares it with `/api/pulse` on every new page, when the tab comes
  back and once a minute. A page where people wait for each other, such as a check-in that is about to open, renders
  `<RefreshEvery>` while they wait, and a page that changes at a known moment renders `<RefreshAt>`.
- A refresh that nobody asked for goes through `useQuietRefresh` (`src/hooks/use-quiet-refresh.ts`), never straight to
  `router.refresh()`. When a refresh gets no answer, or an answer from a newer release, Next.js loads the whole page instead: at
  a meeting with bad Wi-Fi, the QR code on the big screen would turn into the browser's error page, and typed text would be
  gone. So it first asks whether the same release answers (`askPulse`), and waits while something isn't saved. What a whole
  room looks at, such as the big screen of a check-in, passes `whileTyping` and doesn't wait.
- Two people, tabs or devices can edit the same text. A save names the version it started from; when that isn't the
  stored one anymore, nothing is written and the typed text stays on screen. Autosaved text (class work, writing, lesson
  notes) also names the account the page was opened for, because school computers are shared.
- The user guide (`/guide`, `src/modules/guide`) names buttons and headings word for word. When a screen changes, change its text
  there and carry it out again with `npm run guide` (see that module's README). Unit tests fail when a named label is gone.
- Never trust client-supplied scores blindly: validate ranges, rate-limit, and keep server-authoritative timers
  (farm growth, live quiz timing).

## Design system — "editorial civic studio"

Confident, welcoming and student-led — not childish, not corporate.

- Light: background `#F7F5EF` (warm paper), card `#FFFFFF`, foreground ink `#10283F`, primary teal `#146A6D`, accent coral `#E86C55`.
- Dark: background `#10202D`, card `#1C303D`, foreground `#EAF2F4`, primary `#63C7C4`, accent `#E86C55`.
- Game palette utilities: `sun #FFC759`, `leaf #3E9B5B`, `sky #5BA4E6`, `grape #6E56CF`, `berry #B34A8C`
  (Tailwind: `bg-sun`, `text-leaf`, …).
- Type: **Fraunces** for display headings (`font-display`), **Public Sans** for UI/body (`font-sans`).
- Shape: 4px spacing rhythm, 12px card radius, restrained borders, soft shadows. Numbered chapter labels
  ("01 — Speak"), speech-bracket motifs, highlighted underlines on key words.
- Playful areas (farm, kitchen, arcade, achievements) may be more colorful and use Fluent Emoji 3D art via
  `<Emoji name="carrot" />` (`src/components/shared/emoji.tsx`).
- Accessibility: WCAG 2.2 AA contrast, visible focus, keyboard support, labels, `aria-live` for timers/scores,
  `prefers-reduced-motion` respected, never convey meaning by color alone (e.g. timer lights also show text).

## Data flow & rendering

- Server Components fetch via module `queries.ts`; mutations go through Server Actions in `actions.ts`.
- Pages under `(app)` and `admin` are dynamic (they read the session).
- Public pages should stay static where possible (blog may use `export const revalidate = 300`).
- Real-time features (live quiz) use short-polling Route Handlers backed by the database (multi-replica safe).
- There is no job runner. Scheduled things (announcements) become visible by time in the query, and their one-time
  notifications are sent by the next page view that calls `dispatchDueAnnouncements(now)` (hub, announcements, admin).
- `/api/health` checks the database (readiness, smoke tests); `/api/health/live` only answers that the server runs
  (liveness), so a database blip can't restart the app.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (`?sslmode=require` on Azure) |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Better Auth |
| `NEXT_PUBLIC_SITE_URL` | canonical site URL (OG/sitemap, links, QR codes) |
| `NEXT_PUBLIC_SHORT_SITE_URL` | optional: a short address that leads to the site. Everything people type shows it instead (invite cards, check-in and class codes on the big screen, certificates, the printed guide), see `typedOrigin`. Production: GitHub variable `SHORT_SITE_URL` |
| `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD` | bootstrap admin (created only if no admin exists) |
| `SEED_DEMO_USERS`, `SEED_DEMO_PASSWORD` | dev-only demo accounts (`member_demo`, `leader_demo`, `alumni_demo`, `guest_demo`, `waiting_demo` = waiting for parent consent) |
| `SEED_ADMIN_DISPLAY_NAME`, `SEED_DEV_INVITE_CODE` | optional: admin display name (default "Club Advisor"); fixed dev invite code |
| `CLUB_MEETING_ROOM` | optional: the room of the weekly meetings (e.g. "Room 1"). Members see it after the school's name, visitors never do (`src/modules/meetings/place.ts`). Not in the code, because the repository is public. Production: GitHub secret of the same name, set on the app by the deploy job (Bicep param `meetingRoom`) |
| `BETTER_AUTH_TRUSTED_ORIGINS` | optional comma-separated extra origins (e.g. a staging host) |
| `DATABASE_POOL_MAX`, `MIGRATIONS_DIR` | optional: pg pool size (default 10); migrations folder for `db:migrate` (default `./drizzle`) |
| `AGENT_API_TOKEN_SHA256` | optional: SHA-256 (hex) of the AI dev assistant token; unset → `/api/agent/**` answers 404. Production: Container App secret from the Bicep param `agentApiTokenSha256` |
| `AGENT_API_TOKEN` | local/CI only: the raw token used by `npm run feedback -- --env local` and `e2e/feedback.spec.ts` (never on the server) |
| `APP_VERSION` | set in the image from the commit SHA (Docker build arg); stored with feedback so reports map to a release |

## Foundation services cookbook

Copy-paste starting points for module agents. Everything below matches the code in `src/lib/**`
(read the TSDoc there for every option). Shared rules: authorize inside every action, convert
`UserFacingError` to `fail(err.message)`, rate-limit writes, `revalidatePath` after mutations, and never
call Better Auth (`getAuth().api.*`) directly (use `@/lib/auth/session`, `@/lib/auth/actions`, `@/lib/auth/admin`).

### Auth in pages, layouts and actions

```ts
import { getCurrentUser, requireRole, requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";

const viewer = await getCurrentUser();          // SessionUser | null — cached per request
const user = await requireUser();               // redirects to /login?next=<current path> (+ /change-password when required)
const staff = await requireRole("admin", "leader"); // others → /hub?denied=1
if (!can(user, "meetings.manage")) notFound();  // prefer permissions over role lists
```

`src/proxy.ts` only does an optimistic cookie check for members-only prefixes and passes the current
path in the `x-pathname` / `x-search` request headers — it is never the security boundary.
`SessionUser` never contains an email; show `displayName` and `@username` only.

### Creating UGC with moderation + rewards (Server Action)

```ts
// src/modules/forum/actions.ts
"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { forumThreads } from "@/db/schema";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { screenContent } from "@/lib/moderation";
import { rateLimit } from "@/lib/rate-limit";

const threadSchema = z.object({
  title: z.string().trim().min(3, { error: "Add a short title." }).max(120),
  body: z.string().trim().min(1, { error: "Write something first." }).max(5000),
});

export async function createThreadAction(
  _prev: ActionResult<{ id: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = parseForm(threadSchema, formData);
  if (!parsed.success) return parsed.result;

  const limit = await rateLimit(`forum:thread:${user.id}`, { limit: 5, windowSec: 10 * 60 });
  if (!limit.ok) return fail(`You're posting fast — try again in ${limit.retryAfterSec}s.`);

  try {
    // Throws UserFacingError for guests / consent-pending / banned users. Flagged text → "pending".
    const { status, flags } = await screenContent(user, `${parsed.data.title}\n${parsed.data.body}`);
    const [thread] = await db
      .insert(forumThreads)
      .values({ authorId: user.id, title: parsed.data.title, body: parsed.data.body, status, flags })
      .returning({ id: forumThreads.id });
    await award(user.id, REWARDS.forum_post, "forum_post", { refType: "forum_thread", refId: thread.id, once: true });
    await awardBadge(user.id, "first-forum-post"); // idempotent
    revalidatePath("/forum");
    return ok({ id: thread.id }, status === "pending" ? "Thanks! A moderator will review it soon." : "Posted!");
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}
```

Use `initialStatusFor(user, text)` when you only need the status. Reads filter by visibility:

```ts
// src/modules/forum/queries.ts
import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { visibilityWhere } from "@/lib/moderation";

export async function listThreads(viewer: SessionUser, categoryId: string) {
  return db
    .select()
    .from(forumThreads)
    .where(and(eq(forumThreads.categoryId, categoryId), visibilityWhere(viewer, { status: forumThreads.status, authorId: forumThreads.authorId })))
    .orderBy(desc(forumThreads.createdAt));
}
// Single item: if (!canView(viewer, thread)) notFound();  — authors see their own pending items.
```

Every UGC module also exports `moderationSources` (see `ModerationSource` in `@/lib/moderation/types`);
`setStatus` only updates your table — `setContentStatus()` in `@/lib/moderation/queue` adds the audit entry
and the author notification. Return `fullText` (so moderators can read all of it) and
`version: contentVersion(title, body)` (`@/lib/moderation/version`), and pass the version of the text on screen from any
approve button of your own as `expectedVersion`. Set `approvedNotice` when "Your post is live" would be wrong (private content). Always return the real `authorId` from `listPending`/`getItem`: the queue uses it
so student leaders can't moderate their own posts (any module-specific moderator tool should follow the same
rule — only the advisor may act on a leader's own content). Render `<ReportButton targetType="forum_thread" targetId={id} />` on every item for everyone but its author.

### Awarding XP, coins, badges and items

```ts
import { db } from "@/db";
import { award, quizCompleteXp, REWARDS, spendCoins } from "@/lib/economy";
import { awardBadge } from "@/lib/badges";
import { addItems, removeManyItems } from "@/lib/items";
import { seedItemId, getCrop } from "@/modules/farm/items";

// Recommended amounts + automatic daily caps (club timezone). once + ref = one reward per lesson.
await award(user.id, REWARDS.lesson_complete, "lesson_complete", { refType: "lesson", refId: lesson.id, once: true });
await award(user.id, { xp: quizCompleteXp(correct, total), coins: 5 }, "quiz_complete", { refType: "quiz", refId: quiz.id });
if (correct === total) await awardBadge(user.id, "perfect-quiz");

// Buying seeds: spend + add atomically (spendCoins throws UserFacingError "Not enough coins…").
const crop = getCrop("carrot")!;
await db.transaction(async (tx) => {
  await spendCoins(user.id, crop.seedPrice * 3, "shop_purchase", { refType: "item", refId: seedItemId(crop.id), db: tx });
  await addItems(user.id, seedItemId(crop.id), 3, { db: tx });
});

// Cooking: remove every ingredient or nothing (throws UserFacingError listing what's missing).
await removeManyItems(user.id, recipe.ingredients);
```

`award` returns `{ xp, coins, levelUp, newLevel }` (amounts after caps; zeros for guests) and handles
level-up notifications, level/streak badges and the weekly streak. Leaderboards are opt-in:
`setLeaderboardOptIn(user.id, true)`, `getXpLeaderboard()`; `getStats(user.id)` is private to its owner.

### Notifications, audit, settings, time

```ts
import { notify, notifyRoles } from "@/lib/notifications";
import { audit } from "@/lib/audit";
import { rolesWith } from "@/lib/auth/permissions";
import { getSetting } from "@/lib/settings";
import { clubDayKey, formatClub, nextMeetingFrom } from "@/lib/time";
import { listMeetingDates } from "@/config/club";

await notify(answer.authorId, { type: "qa_accepted", title: "Your answer was accepted!", href: `/qa/${q.id}`, emoji: "light-bulb" });
await notifyRoles(rolesWith("content.moderate"), { type: "volunteer", title: "New hours to review", href: "/admin/volunteer" });
await audit(user.id, "meeting.attendance_updated", { targetType: "meeting", targetId: meeting.id, meta: { count } });
const premoderation = await getSetting("premoderation");
const today = clubDayKey();                               // "2027-01-05" in America/Los_Angeles
const label = formatClub(meeting.startsAt, "EEE, MMM d · h:mm a");
const next = nextMeetingFrom(listMeetingDates());         // { date, start, end } | null
```

### A module seed

```ts
// src/modules/learn/seed.ts — runs on every `npm run db:seed`; must be idempotent.
// Don't import Server Actions, next/headers or @/lib/auth/session here.
import type { SeedContext } from "@/lib/seed/types";
import { learnCourses } from "./schema";
import { COURSES } from "./content";

export async function seed({ db, env, adminId, demo, log }: SeedContext): Promise<void> {
  for (const course of COURSES) {
    await db
      .insert(learnCourses)
      .values({ slug: course.slug, title: course.title, createdBy: adminId })
      .onConflictDoNothing({ target: learnCourses.slug }); // stable natural key → safe to re-run
  }
  if (env === "development" && demo.memberId) {
    // optional demo activity — check before inserting so re-runs don't duplicate
  }
  log(`${COURSES.length} courses ready`);
}
```

Services accept `{ db }` (e.g. `award(id, amounts, reason, { db })`) if a seed needs them. A failing module
seed is reported and the others still run (`npm run db:seed` exits non-zero).

### A database test

```ts
// src/modules/forum/__tests__/queries.test.ts
import { expect, it } from "vitest";
import { forumThreads } from "@/db/schema";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";
import { listThreads } from "../queries";

const t = setupTestDb(); // fresh in-memory PGlite (full schema) per test; `@/db` → t.db

it("hides pending threads from other members", async () => {
  const author = await createTestUser(t.db);
  const other = await createTestUser(t.db);
  await t.db.insert(forumThreads).values({ authorId: author.id, categoryId: "c1", title: "Hi", body: "…", status: "pending" });
  expect(await listThreads(author, "c1")).toHaveLength(1);
  expect(await listThreads(other, "c1")).toHaveLength(0);
});
```

More patterns (shared databases, component tests, Playwright) in `src/test/README.md`.
