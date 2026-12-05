# Civic Voices — Architecture

Civic Voices is the web platform for the Civic Voices student club (grades 6–11) at BASIS Independent
Bellevue. It combines a public website with a members-only area for learning, community, club operations,
and games. Many members are minors (some under 13), so **safety and privacy rules below are requirements**.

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
    (site)/            public marketing pages + public blog        (layout: SiteHeader/SiteFooter)
    (auth)/            /login, /signup, /change-password            (layout: centered card)
    (app)/             members-only area; layout calls requireUser() (layout: AppShell with sidebar)
    admin/             admin console; layout calls requireRole("admin","leader")
    api/               route handlers (auth, live polling, feeds)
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
    registry.ts        navigation metadata for every module (members + admin nav)
    seeds.ts           runs every module's seed()
    moderation-sources.ts  collects every module's moderation sources
    <module>/          one folder per feature module (see "Module contract")
  test/                test helpers (createTestDb, factories)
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
| `users.manage`, `invites.manage`, `settings.manage`, `audit.view` | ✓ | – | – | – | – |
| `games.play`, `learn.use` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `rewards.earn` (XP, coins, badges) | ✓ | ✓ | ✓ | ✓ | – |

Members whose `consentStatus` is `pending` (under 13, parent consent not yet confirmed by the advisor) may read,
learn and play, but `content.post` is denied until an admin marks consent as granted.

## Safety & privacy requirements (minors)

1. **Invite-only accounts.** Sign-up requires a valid, unexpired invite code. No public registration.
2. **No student email.** Better Auth needs an email, so accounts use the placeholder
   `<uuid>@users.civicvoices.invalid`. Never display, export, or email it.
3. **Display names, not full names.** Show `displayName` and `@username` only. Encourage "First name + last initial".
4. **No direct messages** between users. All discussion happens in moderated, members-only spaces.
5. **No student uploads** of photos, audio or video. Avatars are generated (`AvatarConfig`: emoji + colors).
6. **Moderation.** All user-generated content (UGC) carries a `status` (`pending | published | hidden | rejected`).
   Use `initialStatusFor(user, text)` when creating content; it applies the word filter, pre-moderation setting,
   and role trust. Authors see their own pending items with an "Awaiting approval" badge; other members see only
   `published`; moderators see everything. Each UGC module exports `moderationSources` so the admin queue can list,
   approve, hide and reject its items. Every UGC item shows a `ReportButton`.
7. **Private progress.** Quiz scores, course progress, attendance, feedback and volunteer hours are visible only to the
   member and to admins/leaders who need them. Leaderboards are **opt-in** (`user_stats.leaderboard_opt_in`, default
   false) and only show opted-in members. Prefer cooperative "club goals" over rankings.
8. **Healthy gamification.** XP/coins/badges are encouraging and never punitive. Streaks are weekly and forgiving.
9. **Members-only community.** Forum, Q&A, yearbook, meeting links and minutes require sign-in. Public pages only show
   club info, schedule, approved blog posts and policies.
10. **Audit.** Admin/moderation actions call `audit()`.
11. Content written for the site must be original, age-appropriate, factual, and in English. Do not invent facts
    about real people. Club facts live in `src/config/club.ts`.

## Shared services (server-only unless noted)

| Import | API (see source for exact types) |
| --- | --- |
| `@/db` | `db` (Drizzle, node-postgres), `type Database` |
| `@/db/schema` | every table (`user`, `userStats`, `ledger`, `userBadges`, `inventory`, `notifications`, `reports`, `auditLog`, `siteSettings`, `invites`, module tables…) |
| `@/lib/auth/session` | `getCurrentUser(): Promise<SessionUser \| null>`, `requireUser(opts?)`, `requireRole(...roles)` |
| `@/lib/auth/permissions` | `can(user, permission)`, `hasRole(user, ...roles)` (client-safe) |
| `@/lib/actions` | `type ActionResult<T>`, `ok(data)`, `fail(error, fieldErrors?)`, `parseForm(schema, formData)` (client-safe types) |
| `@/lib/economy` | `award(userId, { xp, coins }, reason, opts?)`, `spendCoins(userId, amount, reason, opts?)`, `getStats(userId)`, `levelForXp(xp)` |
| `@/lib/badges` | `awardBadge(userId, badgeId)`, `getUserBadges(userId)`; catalog in `@/lib/badges/catalog` |
| `@/lib/items` | `addItems(userId, itemId, qty)`, `removeItems(userId, itemId, qty)`, `getInventory(userId)`; catalog `ITEMS` in `@/lib/items/catalog` |
| `@/lib/notifications` | `notify(userId, n)`, `notifyRoles(roles, n)`, `listNotifications`, `getUnreadCount`, `markRead`, `markAllRead` |
| `@/lib/moderation` | `checkText(text)`, `initialStatusFor(user, text)`, `assertCanPost(user)`, `createReport(...)`, `visibleStatuses(user, authorId)`; types in `@/lib/moderation/types` |
| `@/lib/audit` | `audit(actorId, action, { targetType, targetId, meta })` |
| `@/lib/settings` | `getSetting(key)`, `setSetting(key, value, actorId)` — keys: `announcement`, `premoderation`, `leaderboardsEnabled`, `registrationOpen` |
| `@/lib/rate-limit` | `rateLimit(key, { limit, windowSec })` → `{ ok, retryAfterSec }` (DB-backed) |
| `@/lib/time` | `CLUB_TZ`, `clubNow()`, `clubDayKey(date)`, `clubWeekKey(date)`, `formatClub(date, pattern)` (client-safe) |
| `@/lib/codes` | `inviteCode()`, `shortCode(len)`, `numericPin(len)` |

Arcade scores: `@/modules/arcade/scores` exposes `submitScore(gameId, score, meta)` (Server Action),
`getPersonalBest(userId, gameId)`, `getLeaderboard(gameId, limit)` (opt-in users only), and the client
`<GameShell>` component in `@/modules/arcade/components/game-shell`.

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
  __tests__/         *.test.ts(x)
src/app/(app)/<route>/page.tsx  thin route files that compose module components
```

Conventions:
- IDs: `text("id").primaryKey().$defaultFn(() => crypto.randomUUID())`. Timestamps: `timestamp("created_at", { withTimezone: true }).defaultNow().notNull()`.
- Column names are snake_case in SQL (`timestamp("created_at")`), camelCase in TypeScript.
- Foreign keys to `user.id` use `onDelete: "cascade"` (deleting an account removes its data).
- Add indexes for foreign keys and common filters.
- Markdown is the only rich-text format. Render with `<Markdown source={...} />` (sanitized, no raw HTML).
- Dates are stored in UTC and displayed in `America/Los_Angeles` via `@/lib/time`.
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
  ("01 — Write"), speech-bracket motifs, highlighted underlines on key words.
- Playful areas (farm, kitchen, arcade, achievements) may be more colorful and use Fluent Emoji 3D art via
  `<Emoji name="carrot" />` (`src/components/shared/emoji.tsx`).
- Accessibility: WCAG 2.2 AA contrast, visible focus, keyboard support, labels, `aria-live` for timers/scores,
  `prefers-reduced-motion` respected, never convey meaning by color alone (e.g. timer lights also show text).

## Data flow & rendering

- Server Components fetch via module `queries.ts`; mutations go through Server Actions in `actions.ts`.
- Pages under `(app)` and `admin` are dynamic (they read the session).
- Public pages should stay static where possible (blog may use `export const revalidate = 300`).
- Real-time features (live quiz) use short-polling Route Handlers backed by the database (multi-replica safe).

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (`?sslmode=require` on Azure) |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Better Auth |
| `NEXT_PUBLIC_SITE_URL` | canonical site URL (OG/sitemap) |
| `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD` | bootstrap admin (created only if no admin exists) |
| `SEED_DEMO_USERS`, `SEED_DEMO_PASSWORD` | dev-only demo accounts (`member_demo`, `leader_demo`, `alumni_demo`) |
