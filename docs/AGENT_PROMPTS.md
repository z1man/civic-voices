# Module agent briefs

Reusable briefs for the AI agents that build Civic Voices modules in parallel (see `PROJECT_PLAN.md` §5).
Launch prompt pattern: *"You are the `<module>` module agent for Civic Voices at `D:\Source\Test\civic-voices`.
Read `docs/AGENT_PROMPTS.md` — the **Common brief** and the **`<module>`** section — and follow them exactly."*

---

## Common brief (applies to every module agent)

**Context.** Civic Voices is the web platform of a student club (grades 6–11) at BASIS Independent Bellevue.
Stack: Next.js 16.4 App Router (React 19, Turbopack, `cacheComponents` OFF), Tailwind v4, shadcn/ui (radix-vega,
all components in `src/components/ui`), Drizzle + PostgreSQL, Better Auth. Several other agents are building
other modules **in the same folder at the same time**.

**Read first (in order):** `AGENTS.md` · `docs/ARCHITECTURE.md` (incl. the Foundation services cookbook) ·
`docs/DESIGN.md` (tokens, components, tone/emoji helpers, do/don't) · `docs/PRODUCT_DESIGN.md` (feature intent &
safety) · `src/modules/registry.ts` · `src/config/club.ts` · `src/test/README.md` · the shared services you use
(`src/lib/**`) · your module's existing stub files · relevant Next.js docs in `node_modules/next/dist/docs/`.
Look at an existing finished module (if any) for patterns.

**You own only:** `src/modules/<id>/**`, the route folders listed in your section, and your tests/content files.
Everything else is read-only. Need a shared change (registry, lib, schema index, globals.css, package.json)?
Put it in your final report — do not edit it.

**Hard rules.** No `npm install`, no `next build`, no `next dev` (a shared dev server runs at
http://localhost:3000), no git commits. Server Actions: zod validation → `requireUser`/`can()` → `rateLimit`
→ mutation → `revalidatePath` → `ActionResult`. UGC uses `initialStatusFor()` + `ReportButton` +
`moderationSources`. Never show emails. No DMs. No student uploads. Progress is private. Leaderboards opt-in.
Seeds are idempotent and must not import Server Actions or `next/*` request APIs.

**Foundation notes.** UGC: `screenContent`/`initialStatusFor` on create, filter lists with `visibilityWhere`
(`src/lib/moderation`). Rewards: `REWARDS` in `src/lib/economy.ts` with `once` + `refType`/`refId` (daily caps are
automatic). Client-safe level math: `@/lib/levels`. Arcade: `submitScoreAction` (`@/modules/arcade/actions`).
Only `/api/auth/sign-out|ok|error` are exposed — use Server Actions/services. Per-IP rate limits are skipped on
localhost. Never change the demo account passwords. `XpBar`/`LevelBadge` are server-only; in client components use
`XpProgress`/`LevelMedallion`. Use `hover:bg-muted` for row hovers and `text-{tone}-ink` for colored text.

**Design bar.** Premium, editorial, warm ("editorial civic studio"). Use `PageHeader`, `EmptyState`,
`Section`, `DataList`, `StatCard`, `ToneTile`, `Emoji`, `UserChip`, `Markdown`, `MarkdownEditor`, `StatusBadge`,
`SubmitButton`, `FormMessage`, `RelativeTime`, `celebrate()`; tone helper `tone()` from `src/lib/tones.ts`.
Every page: loading state, empty state, mobile layout (390px), dark mode, keyboard access, focus visible,
`aria-live` for dynamic results, reduced motion respected. Don't wrap members/admin pages in `Container`.

**Verify before finishing.**
1. `npx vitest run src/modules/<id>` — add focused tests for your services (use `setupTestDb()` — see `src/test/README.md`).
2. `npm run typecheck` — fix all errors in your files.
3. `npx eslint src/modules/<id> <your route folders>`.
4. If you changed `schema.ts`: `npm run db:sync` then `npm run db:seed`.
5. Screenshot your pages on the shared dev server (desktop 1280 + mobile 390, light + dark) signed in as
   `member_demo` / `leader_demo` / `admin` (passwords in `.env.local`: `SEED_DEMO_PASSWORD`, `SEED_ADMIN_PASSWORD`).
   If the shared browser is busy, drive the installed Chrome with a throwaway Playwright script and delete it after.
   Fix what looks off. Close browsers when done (RAM is limited).

**Final report.** Routes, tables, actions, exports for other modules, seed content, tests + results, screenshots
reviewed, known gaps, shared-file changes requested.

---

## M1 — site (public website)

Own: `src/app/(site)/page.tsx`, `src/app/(site)/{about,schedule,join,faq,guidelines,privacy}/**`,
`src/app/opengraph-image.tsx` (+ `twitter-image` if useful), `src/app/sitemap.ts`, `src/app/robots.ts`,
`src/modules/site/**`. You may refine `src/components/site/**` (header/footer) — keep their props/behavior.

Build a premium editorial landing site from `CLUB` facts only (never invent facts about people, partners, dates):
- **Home**: hero "Find your voice. Shape your community." (highlight underline), sub-copy from the club
  description, CTAs (Join → `/join`, Meeting details → `/schedule`), a "next meeting" card computed from
  `listMeetingDates()` in club time; mission; three pillars Write / Speak / Engage with chapter labels 01–03;
  "What we do" bento (workshops featuring guests from the AWS technical writing team · speeches · group
  discussions · volunteering opportunities through connections with former Bellevue Mayor Conrad Lee);
  meeting facts (Tuesdays 4:20–5:20 PM, Jan 5 – May 25, 2027, BASIS Independent Bellevue, grades 6–11) with an
  "Add to calendar" link to `/calendar.ics` (built by the meetings module later — link anyway); "Inside the members
  hub" preview grid from `APP_NAV` (emoji tiles); "Latest from the blog" via `listPublishedPosts({ limit: 3 })` from
  `@/modules/blog/queries` (render nothing if empty); safety promise (invite-only, no student emails or photos,
  moderated, no DMs); FAQ teaser; join CTA band.
- **About**: mission, pillars, leadership (Advisor Ms. Liu; Student Leader Neoson Z.), connections, values, how we
  keep members safe.
- **Schedule**: all meeting dates (from config, grouped by month, past/next/upcoming states), location, time,
  calendar link, note that school-holiday exceptions will be posted.
- **Join**: who can join (grades 6–11 at BASIS Independent Bellevue), steps (talk to Ms. Liu → get an invite code →
  sign up), contact (mailto advisor), "Have a code?" form → `/signup?code=…`.
- **FAQ** (accordion), **Guidelines** (community guidelines: kindness, privacy, no personal info, reporting,
  moderation, consequences), **Privacy** (plain-language notice for families: what we collect — username, display
  name, grade, age band, activity; what we don't — email, photos, location; who sees what; under-13 parent consent
  via advisor; deletion requests via advisor email; no ads/selling; hosted on Microsoft Azure in the U.S.;
  "Last updated December 2026"; note that the club will review it with the school).
- OG image (brand card via `ImageResponse`), `sitemap.ts`, `robots.ts` (disallow members/admin routes).
- Motion: subtle reveal on scroll (motion, reduced-motion aware). Lighthouse-friendly (no huge images).

## M1 — admin (admin console)

Own: `src/app/admin/page.tsx`, `src/app/admin/{users,invites,moderation,reports,settings,audit}/**`,
`src/modules/admin/**`. Use F1 services: `src/lib/auth/admin.ts`, `src/lib/moderation/queue.ts`,
`src/lib/settings.ts`, `src/lib/audit.ts`, `src/lib/notifications.ts`. Every action re-checks `can()`.
- **Overview**: counts (members by role, consent pending, pending moderation, open reports, invites active),
  next meeting (from config), recent audit entries, quick actions.
- **Members**: searchable/filterable table (role, consent, banned); row actions: change role, mark consent
  granted/pending, reset password (show temporary password once with copy button + warning), ban/unban, delete
  (type username to confirm). Mobile-friendly cards on small screens.
- **Invites**: create (role, max uses, expiry days, note) → show code + signup URL + copy; printable invite card
  (club branding, QR code to `/signup?code=` via the `qrcode` package as SVG/data URL, instructions); list with
  uses/expiry/status, revoke.
- **Moderation**: unified queue across `MODERATION_SOURCES` (empty until community modules exist — design the empty
  state well); approve / hide / reject with note; filter by type.
- **Reports**: open reports with target preview (via source `getItem`), resolve/dismiss with note, act on content.
- **Settings**: announcement banner (text, link, tone, preview), pre-moderation toggle, leaderboards toggle,
  registration open toggle.
- **Audit log**: paginated, filter by action/actor, readable descriptions.
- Leaders see only what `can()` allows (moderation/reports/overview); admins see all.

## M1 — hub (member home)

Own: `src/app/(app)/hub/**` (`page.tsx`, `achievements`, `notifications`, `settings`), `src/app/(app)/u/[username]/**`,
`src/modules/hub/**`.
- **Dashboard** `/hub`: greeting by club time of day + display name; `?welcome=1` onboarding dialog (3 short
  steps: what's here, safety, pick an avatar → settings); stats row (level ring with XP, coins, weekly streak,
  badges count); next meeting card from `CLUB` schedule (RSVP comes in M3); "Explore" grid of `APP_NAV` modules
  (ToneTile + emoji; mark modules not yet built as "Coming soon"); recent badges; recent notifications; consent
  pending explainer if applicable. Design it so later milestones can drop in widgets (export a `HubSection`
  pattern and document where widgets go in `src/modules/hub/README.md`).
- **Achievements**: badge catalog (earned vs locked with criteria), level ladder explanation, XP history from the
  ledger (private), club goals placeholder.
- **Notifications**: full list with unread filter, mark read / mark all read.
- **Settings**: display name (validated like sign-up), avatar picker (`AvatarPicker`), leaderboard opt-in toggle,
  theme, link to change password, account info (username, role, grade, consent status), privacy note.
- **Profile** `/u/[username]`: members-only; avatar, display name, @username, role badge, class/grade, badges;
  private stats only for self/admins.

## M2 — learn · practice · speech · live

*(Briefs to be expanded when M2 starts — see PRODUCT_DESIGN.md §3 and the feature/tech research.)*
- **learn**: tables `learn_courses`, `learn_lessons`, `learn_progress`; seed from `content/courses/**`; `/learn`
  path UI (Duolingo-like), lesson reader + "check your understanding", mark complete (rewards), `/admin/courses`
  editor; exports `getContinueLearning(userId)`, `getLearningSummary(userId)`.
- **practice**: `practice_quizzes`, `practice_questions`, `practice_attempts`; seed from `content/quizzes/*.json`;
  player with server-side grading + explanations, daily challenge (deterministic by club day), history,
  `/admin/quizzes` builder; exports `getDailyChallengeStatus`, `getPracticeSummary`, `getQuizForHost`.
- **speech**: timing-light timer (presets from `content/speech/speech-types.json`, fullscreen projector mode),
  Table Topics deck (`content/speech/table-topics.json`), speech log, rubric peer feedback (private, moderated).
- **live**: Kahoot-style live quiz using practice quizzes; PIN join; polling route handlers; speed scoring; podium.

## M3 — meetings · forum · qa · blog · volunteer

- **meetings**: 21 meetings from `listMeetingDates()`, RSVP, check-in code/QR window, agenda/minutes, attendance
  export, `/calendar.ics`; exports `getNextMeetingForUser`, `getAttendanceSummary`. NOTE: an interim
  `src/app/(site)/calendar.ics/route.ts` (built in M1 from `CLUB.schedule`) exists — take it over and extend it
  from DB meetings (cancellations, titles), keeping UIDs `civic-voices-meeting-<date>@civicvoices` stable.
- **forum**: categories (Announcements locked, Introductions, Speech Practice, Writing Workshop, Civic Ideas,
  Volunteering & Projects, Lounge), threads, replies, reactions, pin/lock, moderation, search.
- **qa**: questions/answers, helpful votes (no downvotes), accepted answer, ask-the-advisor, tags, search.
- **blog**: implement the `src/modules/blog/queries.ts` contract; public index/article, member studio, review &
  publish in `/admin/blog`, RSS; export `createBlogDraft()`. NOTE: replace the interim
  `src/app/(site)/blog/page.tsx` "coming soon" page built in M1.
- **volunteer**: opportunities from `content/volunteer/opportunities.json`, hours log, advisor approval, summary.

## M4 — farm · kitchen · arcade

- **farm** (种菜): owns `src/modules/farm/items.ts`; real-time server-authoritative growth, watering boost,
  harvest to inventory, seed shop, sell crops, visit & help classmates (no stealing), daily gift, club goal.
- **kitchen** (做菜): owns `src/modules/kitchen/items.ts`; recipes from crops + pantry, cooking mini-game
  (chop/stir/heat/plate → stars), orders board, recipe book.
- **arcade-puzzle**: `/arcade` lobby + `/arcade/[game]` route + games 2048, minesweeper, sudoku, memory, civicle
  (`content/arcade/civicle-*.txt|json`).
- **arcade-action**: games snake, blocks, breakout, typing (`content/arcade/typing-passages.json`), gomoku.

## M5 — writing · yearbook · polish

- **writing**: prompts (`content/writing/prompts.json`), drafts + versions, peer review rubric, advisor feedback,
  submit to blog via `createBlogDraft()`.
- **yearbook** (校友录): class-year pages, member entries, moderated signatures, alumni section.
- Hub widgets for all modules, security review, accessibility & performance passes.
