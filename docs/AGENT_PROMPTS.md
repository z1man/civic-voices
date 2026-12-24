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

Five agents build these modules **in parallel** (2026-12-06). Recent, finished modules to copy patterns from:
`src/modules/feedback` (admin inbox, notifications, route handlers, CLI), `src/modules/speech` (moderated private UGC,
`moderation.ts`, privacy tests), `src/modules/practice` (seeding from `content/*.json`, staff editor),
`src/modules/live` (route handler + tests). Their `README.md` files explain the decisions.

**Shared rules for every M3 agent (in addition to the Common brief).**
- Everything you need already exists: permissions (`content.post`, `content.moderate`, `blog.write`, `blog.publish`,
  `meetings.manage`, `volunteer.approve`), `REWARDS` (`forum_post`, `forum_reply`, `qa_question`, `qa_answer`,
  `qa_answer_accepted`, `blog_published`, `meeting_rsvp`, `meeting_attend`, `volunteer_hours`), badges
  (`first-forum-post`, `first-question`, `helpful-answer`, `published-author`, `first-meeting`,
  `perfect-attendance-month`, `volunteer-5`, `volunteer-20`), nav entries in `src/modules/registry.ts`, your
  `schema.ts`/`seed.ts`/`moderation.ts` stubs (already re-exported/registered in `src/db/schema/index.ts`,
  `src/modules/seeds.ts`, `src/modules/moderation-sources.ts`) and placeholder pages you replace.
- UGC visible to other members (forum, Q&A, blog) goes through `screenContent()` → `status` + `flags`, lists filter
  with `visibilityWhere`, every item shows `<ReportButton>`, and your `moderationSources` implement `listPending`,
  `countPending`, `getItem` (any status, real `authorId`) and `setStatus`. `setStatus` **only updates your table** —
  the admin queue calls it through `setContentStatus()` (`@/lib/moderation/queue`), which adds the audit entry and the
  author notification; your own moderator buttons (hide, restore) should also go through `setContentStatus()`.
  Student leaders never moderate their own content.
- Authors can edit (re-screened — a hidden/rejected item goes back to pending) and delete their own items.
- Show people with `<UserChip>` (display name + @username) in members-only pages. Public pages (blog) show the
  display name only — no @username, no avatar link (profiles are members-only).
- Notifications: `notify()` / `notifyRoles()`; never notify the actor about their own action.
- Write focused DB tests for privacy, permissions (guest, consent-pending, banned, leader-on-own-content), status
  filtering and rewards (`once` refs). Reuse `setupTestDb()` and `createTestUser()`.
- **Do not edit** `src/modules/hub/widgets.tsx` (HUB_WIDGETS), `src/modules/hub/config.ts` (BUILT_MODULES),
  `src/modules/registry.ts`, `src/app/sitemap.ts`, `src/proxy.ts`, `e2e/**`, `drizzle/**`, `docs/**` (except your
  module README). Instead create `src/modules/<id>/components/hub-widget.tsx` (async Server Component
  `({ user, now }: HubWidgetProps)`, returns `null` when there is nothing useful) and list it in your final report;
  the integrator registers it, adds your module to `BUILT_MODULES`, writes `e2e/m3.spec.ts` and generates the migration.
- Your final report must also list: the browser journeys an e2e test should cover (with exact button/label text),
  and any route that contains a member's username (none expected — the feedback module redacts such paths).

### meetings

Own: `src/modules/meetings/**`, `src/app/(app)/meetings/**`, `src/app/admin/meetings/**`,
`src/app/(site)/calendar.ics/route.ts` (take over the interim feed). **Also granted** (only you edit them in M3):
`src/modules/hub/components/next-meeting-card.tsx` + its use in `src/modules/hub/components/dashboard.tsx`, and
`src/modules/admin/components/overview/next-meeting.tsx` — replace their config-only data with yours, keep
`summarizeNextMeeting()` working as the fallback (hub tests use it).
- **Tables**: `meetings_meetings` (date `YYYY-MM-DD` unique, `kind` regular|special, `status` scheduled|cancelled,
  `title`, `starts_at`/`ends_at` timestamptz, `location`, `agenda` md, `minutes` md, `cancel_reason`,
  check-in `code` + `check_in_opened_at` + `check_in_closes_at`, `created_by`, timestamps), `meetings_rsvps`
  (meeting, user, `response` going|maybe|not_going, unique per meeting+user), `meetings_attendance` (meeting,
  user, `method` code|staff, `checked_in_at`, `marked_by`, unique per meeting+user).
- **Seed** (all envs, idempotent by date): every `listMeetingDates()` date as a regular meeting titled "Club meeting"
  at `CLUB.schedule` time/location (`clubDateTime`). Never overwrite staff edits. Dev only: an agenda on the next
  meeting and a "going" RSVP from member_demo.
- **Members**: `/meetings` — next meeting hero (date/time in club time, countdown, RSVP buttons, "N members are
  going" count only, check-in CTA while the window is open), upcoming list grouped by month, past meetings with
  "Minutes" links and the member's own attended mark; `/meetings/[date]` — agenda, minutes (after the meeting),
  RSVP, check-in, cancelled state; `/meetings/check-in` — code form, `?code=` prefill from the QR, success
  celebration (`celebrate()`) with XP. Agenda/minutes/location details are members-only.
- **Staff** (`meetings.manage`): `/admin/meetings` — term overview with going/attended counts, "Add a special
  meeting" (date, time, title, location); `/admin/meetings/[date]` — edit title/time/location/agenda/minutes,
  cancel/restore with reason, open check-in (generates a 6-char `shortCode()`, duration 15/30/60 min) / close it,
  projector view (fullscreen big code + QR to `${SITE_URL}/meetings/check-in?code=…` via `qrMatrix()` from
  `src/modules/admin/qr.ts`, live countdown, reduced-motion aware), attendance roster (every active member with RSVP
  and present/absent; mark present/absent manually), CSV export route (display name, @username, role, RSVP,
  attended, method — never emails; staff-authorized route handler), "Send reminder" notification to members who
  RSVP'd going/maybe (once per meeting, audited).
- **Rules**: check-in only while the window is open and the meeting isn't cancelled; members/leaders/alumni/admins
  can check in (`can(user, "rewards.earn")`), guests can't; consent-pending members can RSVP and check in (not UGC);
  rate-limit code attempts (10 per 10 min per user); one attendance per member per meeting. RSVPs and attendance
  are private to the member and staff (others see counts only). Staff can open check-in only on the meeting's club
  day (so tests and special sessions use "Add a special meeting" for today). Rewards: `meeting_rsvp` and
  `meeting_attend` with `once` + `refType: "meeting"`; badges `first-meeting` (first check-in) and
  `perfect-attendance-month` (attended every non-cancelled meeting of a club-time month once that month's last
  meeting is attended). Audit staff actions.
- **`/calendar.ics`**: from DB meetings (titles, special meetings, `STATUS:CANCELLED` for cancelled ones), keep UIDs
  `civic-voices-meeting-<date>@civicvoices`, no agenda/minutes/members-only details; fall back to `CLUB.schedule`
  if the DB is unavailable. Also offer a single-meeting "Add to calendar" link.
- **Exports**: `getNextMeetingForUser(user, now)` (meeting, own RSVP, going count, check-in open?, attended?) and
  `getAttendanceSummary(userId)` (attended / held so far / this month) for the hub and profile.

### forum

Own: `src/modules/forum/**`, `src/app/(app)/forum/**`.
- **Tables**: `forum_categories` (slug, name, description, emoji, tone, sort, `staff_only_threads`),
  `forum_threads` (category, author, title, body md, status, flags, `pinned`, `locked`, `reply_count`,
  `last_activity_at`, `edited_at`), `forum_posts` (thread, author, body, status, flags, `edited_at`),
  `forum_reactions` (target type thread|post, target id, user, `emoji` from a fixed set of 4 Fluent keys — pick
  friendly ones that exist in `src/lib/emoji-manifest.ts`, e.g. thumbs-up, party-popper, light-bulb, sparkling-heart;
  unique per target+user+emoji).
- **Seed** (all envs, by slug): Announcements (staff-only threads, created locked), Introductions, Speech Practice,
  Writing Workshop, Civic Ideas, Volunteering & Projects, Lounge — original one-line descriptions. Dev only: a
  welcome thread in Introductions by leader_demo with one reply from member_demo.
- **Pages**: `/forum` (category cards with thread counts and latest activity, "Start a discussion"), `/forum/c/[slug]`
  (pinned first, then newest activity, pagination), `/forum/t/[threadId]` (thread + replies, reply form, reactions
  with counts and aria-pressed toggles, report buttons, author edit/delete, moderator pin/lock/hide), `/forum/new`
  (`?category=`), `/forum/search?q=` (published titles/bodies, simple ILIKE, highlighted matches).
- **Rules**: posting needs `content.post`; locked threads accept no replies; staff-only categories accept threads only
  from `content.moderate`; deleted items render as "Removed by the author" placeholders when they have replies.
  Moderation sources `forum_thread` + `forum_post`. Rewards `forum_post` / `forum_reply` (on first publish), badge
  `first-forum-post`. Notify the thread author about new published replies. Rate-limit writes and reactions.
- **Hub widget**: "Recent discussions" (3–5 latest published threads the member can see).

### qa

Own: `src/modules/qa/**`, `src/app/(app)/qa/**`.
- **Tables**: `qa_questions` (author, title, body md, `tags` text[] from a fixed list — writing, speaking, civics,
  volunteering, club, site-help, other — `ask_advisor`, status, flags, `accepted_answer_id`, `answer_count`,
  `last_activity_at`, `edited_at`), `qa_answers` (question, author, body, status, flags, `edited_at`), `qa_votes`
  (answer, user — "helpful" only, no downvotes, unique, can't vote for your own answer).
- **Seed**: none in production. Dev only: one answered question (member_demo asks, leader_demo answers, accepted).
- **Pages**: `/qa` (filters: all / unanswered / answered / mine, tag chips, search box, cards with answer count,
  accepted check, "Advisor" marker), `/qa/ask` (title, body, tags, "Ask the advisor" switch with explanation),
  `/qa/[questionId]` (question, answers sorted accepted → most helpful → oldest, helpful toggle with count, answer
  form, accept/unaccept by the asker or staff, report buttons, edit/delete own, moderator hide).
- **Rules**: `content.post` to ask/answer/vote; answers by admins show an "Advisor" badge, leaders "Student leader".
  `ask_advisor` notifies admins; new published answer notifies the asker; acceptance notifies the answerer.
  Moderation sources `qa_question` + `qa_answer`. Rewards `qa_question`, `qa_answer`, `qa_answer_accepted` (`once`
  per answer, not for answering your own question), badges `first-question`, `helpful-answer`.
- **Hub widget**: "Questions you could help with" (unanswered, not your own).

### blog

Own: `src/modules/blog/**`, `src/app/(site)/blog/**` (replace the interim "coming soon" page; add `[slug]` and an RSS
route such as `feed.xml/route.ts`), `src/app/(app)/studio/blog/**`, `src/app/admin/blog/**`.
- **Contract (fixed)**: keep `listPublishedPosts(opts?)` and `PublicPostSummary` in `queries.ts` exactly (home page and
  `src/app/sitemap.ts` use them; they must also work at build time without a DB → catch and return `[]` only in
  callers that already do). Add `getPublishedPost(slug)` and a server-only `createBlogDraft({ authorId, title, body,
  tags?, source })` service for the Writing Lab (M5).
- **Tables**: `blog_posts` (slug unique, title, excerpt, body md, `cover_emoji`, `tone`, `tags` text[], author,
  `status` draft|in_review|changes_requested|published|declined, `moderation_status` (ContentStatus, for hiding
  after reports), flags, `review_note`, `reviewed_by`, `submitted_at`, `published_at`, `reading_minutes`, timestamps).
- **Workflow**: authors with `blog.write` write drafts in `/studio/blog` (MarkdownEditor with preview, cover emoji +
  tone picker from a curated list, tags, live reading time) → "Submit for review" (screened; flags shown to
  reviewers) → reviewers with `blog.publish` in `/admin/blog` publish, request changes (note back to the author) or
  decline. A leader can't publish their own post (needs the advisor or another leader); admins can. Published posts
  are edited/unpublished by staff only; authors see them read-only. Drafts are private to the author.
- **Public**: `/blog` (featured latest post + grid, tag filter, empty state), `/blog/[slug]` (`generateMetadata`,
  display name, date, reading time, emoji cover, Markdown body, tags, "More from the club", ReportButton for signed-in
  members), RSS 2.0 feed. Revalidate public pages after publish/unpublish (`revalidatePath`). Hidden/unpublished →
  404. Moderation source `blog_post` (`getItem`/`setStatus` for reports; `listPending` may return in-review posts).
- **Rewards**: `blog_published` once per post + badge `published-author`; notify the author on publish /
  changes requested / declined; notify reviewers (`notifyRoles(rolesWith("blog.publish"))`) on submit.
- **Hub widget**: "Your drafts" (count + continue link) or the latest post when there are none.

### volunteer

Own: `src/modules/volunteer/**`, `src/app/(app)/volunteer/**`, `src/app/admin/volunteer/**`, `content/volunteer/**`.
- **Tables**: `volunteer_opportunities` (id slug, org, title, description, category, `age_requirement`, location,
  url, `verified_at` (YYYY-MM), notes, `active`, `source` content|staff, `created_by`, timestamps),
  `volunteer_logs` (user, opportunity nullable, `organization`, `activity`, `served_on` date, `hours`
  numeric(4,2) 0.25–12 in 0.25 steps, `reflection`, `status` pending|approved|rejected, `review_note`,
  `reviewed_by`, `reviewed_at`, `rewarded_at`, timestamps).
- **Seed**: the 18 opportunities from `content/volunteer/opportunities.json` (all envs, upsert by id, keep staff
  edits — follow the practice seed). Dev only: one pending and one approved log for member_demo. Optionally spot-check
  a few opportunity URLs (they were verified in Dec 2026) and update `verifiedAt`/notes in the JSON if a page moved.
- **Pages**: `/volunteer` (hero with a cooperative club total "Together we've served N hours" — no names, category
  chips, age filter, cards with org/title/age requirement/"Verified Dec 2026", external links with
  `target="_blank" rel="noopener noreferrer"` and an external-link icon/label, a clear "Check with a parent or
  guardian before you sign up" notice), `/volunteer/[id]`, `/volunteer/hours` (my log, totals approved/pending,
  "Log hours" form — pick an opportunity or type an organization — edit/delete pending entries), `/volunteer/summary`
  (printable service record of approved hours grouped by organization with totals and dates, print CSS, no
  email/ID), `/admin/volunteer` (`volunteer.approve`: pending queue with approve/reject + note, approved history,
  opportunities manager to add/edit/archive staff listings).
- **Rules**: logs are private (member + admin). Members/leaders/alumni can log (`rewards.earn`); guests can't;
  consent-pending members can log hours (private, not UGC). Can't log future dates; max 12 hours per entry. Rewards on
  approval: `volunteer_hours` × hours (rounded) with `once` + `refType: "volunteer_log"`; badges `volunteer-5`,
  `volunteer-20` by total approved hours. Notify the member on approve/reject and admins on new logs. Audit reviews.
- **Hub widget**: "Your service hours" (approved total + pending count + log link).

## M4 — farm · kitchen · arcade

- **farm** (growing crops): owns `src/modules/farm/items.ts`; real-time server-authoritative growth, watering boost,
  harvest to inventory, seed shop, sell crops, visit & help classmates (no stealing), daily gift, club goal.
- **kitchen** (cooking): owns `src/modules/kitchen/items.ts`; recipes from crops + pantry, cooking mini-game
  (chop/stir/heat/plate → stars), orders board, recipe book.
- **arcade-puzzle**: `/arcade` lobby + `/arcade/[game]` route + games 2048, minesweeper, sudoku, memory, civicle
  (`content/arcade/civicle-*.txt|json`).
- **arcade-action**: games snake, blocks, breakout, typing (`content/arcade/typing-passages.json`), gomoku.

## M5 — yearbook · polish

- **writing**: moved to M6 (below).
- **yearbook** (class pages and alumni book): class-year pages, member entries, moderated signatures, alumni section.
- Hub widgets for all modules, security review, accessibility & performance passes.

## M6 — the learning platform (classes · events · announcements · resources · writing · courses)

Owner request (2026-12-24): turn the site into a mature, professional place to learn online, attend class, publish
information, organize activities and share. Seven agents build these parts **in parallel**; the integrator builds
search, the calendar, the hub, the public home page, insights and the shared foundation.

**Shared rules for every M6 agent (in addition to the Common brief).**

- **Everything shared already exists.** Read these before writing code, and use them instead of your own copies:
  - `@/lib/text` (plainText, excerpt, truncate, countWords, extractHeadings, highlightSegments, escapeLike, normalizeSearch,
    plural, parsePage/pageCount/clampPage, slugify, **safeHttpsUrl** for every link people type, safeAppPath, urlHost).
  - `@/lib/dates` (isDateKey, isTimeOfDay, clubTimeOfDay, formatDay, formatTimeRange, formatSpan, relativeDay, dueLabel,
    startsLabel, addDays, groupByMonthOf…) and `@/lib/time` (clubDateTime to turn a form's date + time into an instant).
  - `@/lib/csv` (toCsv, csvResponse), `@/lib/codes` (shortCode, normalizeShortCode, SHORT_CODE_PATTERN).
  - `@/hooks/use-server-action` (run an action from a click, with toasts), `@/components/auth/use-action-form` (forms).
  - `@/components/shared/*`: TabNav (sub-page tabs), FilterChips, SearchForm, ShareButton, CopyButton, DateTile (takes a
    `tone`), ConfirmDialog, MarkdownEditor, Markdown (`headingIds`), StatusBadge, UserChip, EmptyState, StatCard, DataList.
- **Already registered for you** (don't edit these files): nav entries and `LIVE_MODULES` in `src/modules/registry.ts`;
  permissions `classes.manage`, `classes.manage_all`, `events.manage`, `announcements.publish`,
  `announcements.publish_public`, `resources.manage`; `REWARDS` `class_attend`, `assignment_submitted`,
  `event_register`, `event_attend`, `resource_shared`, `writing_submitted`, `peer_review`; badges `first-class`,
  `first-assignment`, `first-event`, `events-5`, `resource-sharer`, `first-draft`, `feedback-giver`; the
  `schema.ts`/`seed.ts`/`moderation.ts`/`search.ts`/`calendar-source.ts` stubs in your module (fill them in and keep the
  export names). Contracts: `@/lib/search/types` + `@/lib/search/match` (copy `src/modules/forum/search.ts`) and
  `@/lib/calendar/types` (copy `src/modules/meetings/calendar-source.ts`).
- **Patterns to copy:** `src/modules/meetings` (schema checks, `access.ts` that reloads the account, zod in services,
  transactions + row locks, audit, notifications, check-in, roster, CSV), `src/modules/blog` (versioned review, public
  pages, revalidation), `src/modules/volunteer` (staff listings, private records), `src/modules/forum` (UGC).
- **Tone of the product:** a calm, professional learning platform for grades 6–11 and their families. Clear labels, real
  information density, no filler copy, no jokes in staff screens. One emoji per header or card at most. Say **XP**;
  don't mention coins (hidden in the UI until the games ship).
- **Never invent facts.** Production seeds must not contain made-up classes, events, people, dates or partners. Demo
  data goes behind `env === "development"` and uses the demo accounts only.
- **Staff-written text** that members or the public read goes through `checkText` and is refused when flagged (copy
  `assertCleanText` in `src/modules/meetings/mutations.ts`). **Student-written text** others can see is UGC
  (`screenContent`, status, flags, ReportButton, moderation source).
- **Dev database:** `npm run db:sync` pushes everyone's schema from the shared working tree. If it fails because another
  agent's schema is half-written, wait a minute and retry. Never drop or reset the database.
- **Do not edit** `src/modules/registry.ts`, `src/modules/hub/**`, `src/modules/admin/**`, `src/modules/{search,calendar}/**`,
  `src/modules/site/**`, `src/components/**`, `src/lib/**`, `src/app/sitemap.ts`, `src/proxy.ts`, `e2e/**`, `drizzle/**`,
  `docs/**`. Write `src/modules/<id>/components/hub-widget.tsx` (an async Server Component taking `{ user, now }`, null when
  there is nothing useful) and the integrator registers it.
- **Tests:** focused DB tests for privacy, permissions (guest, consent-pending, paused, leader outside their own class or
  content), state rules, races and one-time rewards. Don't test trivial getters or labels.
- **Final report** (concise): routes; tables; exports for others; audit actions as `"x.y": "Plain-words summary"` lines;
  notification types; public-page query functions for the sitemap; browser journeys for e2e with the exact button and
  label text; tests and results; known gaps; shared changes you need.

### classes (two agents share this module)

Read `src/modules/classes/{constants,schema,access,service}.ts` first: the integrator wrote the tables, access rules and
state logic, and both agents build on them. Don't change them; ask for changes in your report. Start every read and write
with `getClassAccess` / `requireClassManager` / `requireClassStudent`.

**Privacy.** Submissions, scores, feedback and attendance are visible to the student and that class's teachers (and the
advisor), never to classmates. Online rooms, places, plans and materials are for members of the class. A score or
feedback the teacher hasn't returned yet is never sent to the student.

#### classes-teacher

Own: `src/modules/classes/staff/**`, `src/app/admin/classes/**`, `src/modules/classes/seed.ts`,
`src/modules/classes/__tests__/staff*.test.ts`.

- `/admin/classes`: the classes you teach (the advisor sees all), filter Active / Draft / Archived, cards with next
  session, student count and "N to grade"; `/admin/classes/new`: title, summary, description, emoji + tone, enrollment,
  size limit, schedule note, place, online room, and **Follow a course** (a published course from `learn`): creates a
  course material plus one lesson material per published lesson, in order.
- `/admin/classes/[classId]` with `TabNav` (Overview, People, Sessions, Assignments, Gradebook, Materials, Settings):
  - **Overview**: status control with plain-language consequences (publish draft → active, archive, reopen), join card
    (big code, copy link `<origin>/classes/join?code=…`, QR from `qrMatrix()` in `src/modules/admin/qr.ts`, "New code"),
    next session, work waiting to be graded, post/edit/pin/delete class updates.
  - **People**: roster with attendance and average, add a student or co-teacher by name/username search (staff only;
    co-teachers must hold `classes.manage`; never remove the last teacher), remove.
  - **Sessions**: list (upcoming/past); add one session or a weekly series (first date, start/end time, number of weeks up
    to 20); `sessions/[sessionId]`: details, plan, recap, cancel with a reason / restore / delete, and the attendance
    roster (Present / Late / Excused / Absent, "Mark everyone present"), from 30 minutes before the start.
  - **Assignments**: list with turned-in / returned / missing counts; create and edit (draft → published → closed);
    `assignments/[assignmentId]`: every student with their state; `…/grade/[userId]`: the work beside score + feedback,
    **Save** (private) and **Return to student**, previous/next student. Grading carries the `attempt` it was based on and
    is refused if the student turned in a newer one. Show filter flags on the work.
  - **Gradebook**: students × assignments with a sticky name column, averages, and `gradebook.csv` (route handler:
    display name, username, scores; never emails).
  - **Materials**: handout (Markdown), external link (https only), or a course / lesson / quiz / library resource picked
    from what is published; attach to a session or the whole class; move up/down; edit; delete.
  - **Settings**: edit details; delete only while no student has turned anything in (type the title to confirm).
- **Rules.** Leaders manage only the classes they teach. Marking present/late awards `class_attend` once per session
  (`refType: "class_session"`) and `first-class`; correcting it later keeps the reward. Publishing an assignment,
  returning work, cancelling or moving a session and posting an update notify the class's active students (never the
  actor). Audit every change (`class.*`). An archived class is read-only for everything except reopening and grading.
- **Seed** (dev only): one active class "Speak Up: Public Speaking Lab" taught by leader_demo with member_demo enrolled,
  following `public-speaking-101`: a past session with attendance, two upcoming sessions, one returned and one open
  assignment, a class update. Idempotent.

#### classes-student

Own: `src/modules/classes/student/**`, `src/app/(app)/classes/**`, `src/modules/classes/{search,calendar-source}.ts`,
`src/modules/classes/components/**`, `src/modules/classes/__tests__/student*.test.ts`, `src/modules/classes/README.md`.

- `/classes`: your classes (next session, **Join class** while the room is open, "N to do"), classes you teach (link to
  **Manage**), a join-with-code box, open classes you can join, past classes. Helpful empty state for a new member.
- `/classes/join?code=`: shows the class (title, summary, teachers, schedule) before **Join this class**. Wrong codes are
  rate-limited (10 per 10 minutes) and never reveal whether a class exists.
- `/classes/[classId]` with `TabNav` (Overview, Sessions, Assignments, Materials, People, Grades). Someone who isn't
  enrolled sees an "About this class" page if enrollment is open (with a join button) and "not found" otherwise.
  - **Overview**: next session with the room button or place, to-do list (missing first, then by due date), pinned and
    recent updates, about, **Leave class** (confirm).
  - **sessions/[sessionId]** is the classroom: status (starts in… / live now / ended / cancelled), **Join class** (opens
    the online room in a new tab with the host name shown; only while `isRoomOpen`), plan, materials, linked assignments,
    recap, your attendance.
  - **assignments/[assignmentId]**: instructions, due date, points, state; Markdown editor with debounced autosave and a
    visible "Saved" state, optional https link to the work, **Turn in** (confirm; says when it will be late), **Take it
    back** before it is returned, returned score + feedback, **Revise and turn in again** when allowed. First turn-in awards
    `assignment_submitted` once and `first-assignment`, and notifies the teachers. Screen the text with `checkText` and store
    the flags; don't block it (only teachers read it). Members waiting for parent consent see why they can't turn work in.
  - **materials/[materialId]** renders handouts; other kinds link out (external links in a new tab, with the host name).
  - **People**: teachers and classmates (`UserChip`). **Grades**: your returned scores, average and attendance. Private.
- **Contracts:** calendar items for sessions (kind `class`) and due dates (kind `deadline`, badge = work state) in your own
  classes only; search over your classes, sessions, materials and assignments; hub widget "Your classes" (next session +
  work due in the next 7 days or missing); export `getClassTodos(viewer, { now, days })` for the hub.

### events

Own: `src/modules/events/**`, `src/app/(app)/hub/events/**`, `src/app/(site)/events/**`, `src/app/admin/events/**`.

- **Tables**: `events_events` (slug unique, title, summary, description md, `kind` workshop|talk|competition|service|
  social|field_trip|showcase|other, emoji, tone, `audience` members|public, `status` draft|published|cancelled,
  starts/ends_at, location, `location_public` default false, `online_url`, capacity, `waitlist`, registration_closes_at,
  `family_note` (what families should know, e.g. a permission slip), cancel_reason, recap md, check-in code + window,
  reminder_sent_at, created_by, edited_by, version/updated_at), `events_registrations` (event, user, status
  registered|waitlisted|cancelled, position by created_at, unique), `events_roles` (event, title, description, slots) +
  `events_role_signups` (role, user, unique), `events_attendance` (event, user, method code|staff, marked_by, unique),
  `events_ideas` (author, title, details, ContentStatus + flags, `outcome` open|planned|declined, staff note, event_id)
  + `events_idea_votes` (idea, user, unique).
- **Members** `/hub/events`: upcoming (featured next event, then a list by month), "You're signed up", past events with
  recaps, kind filter; `/hub/events/[slug]`: date, place, online room (only for people signed up, and only from 15 minutes
  before), what to expect, family note, spots left, **Sign up** / **Join the waitlist** / **Cancel my spot**, helper roles
  with open slots, check-in, recap, add to calendar (.ics for one event), ShareButton for public events;
  `/hub/events/check-in`; `/hub/events/ideas`: suggest an event, vote, see what was planned (UGC, moderated).
- **Public** `/events` and `/events/[slug]` (site shell, `pageMetadata`, Event JSON-LD, no cookies needed): only published
  public events. Show the exact place only when `location_public`; otherwise "Location shared with members". Never show who
  signed up, only spots left. Also list the weekly Tuesday meetings card linking to `/schedule`. Signed-in members get a link
  to sign up in the hub. Good empty state when nothing is planned.
- **Staff** `/admin/events` (upcoming / drafts / past / ideas), `new`, `[eventId]` with tabs (Details, Sign-ups, Helpers,
  Check-in, Recap): publish, cancel with a reason, restore, duplicate, delete drafts, move people off the waitlist, mark
  attendance, CSV, one reminder, open check-in for 15/30/60 minutes with a projector view (code + QR), turn an idea into a
  draft event.
- **Rules.** Sign-ups need `rewards.earn` (guests can look). Capacity and waitlist promotion are exact under concurrency
  (lock the event row): when someone cancels, the first person waiting is promoted and notified. Time, place or status
  changes notify everyone signed up or waiting. Check-in follows the meetings rules. Rewards `event_register` and
  `event_attend` once per event; badges `first-event`, `events-5`. Audit `event.*`. A leader can't publish a **public**
  event without the advisor: `announcements.publish_public` is required to set or publish `audience: "public"`.
- **Seed**: nothing in production. Dev: one upcoming public workshop with 12 spots and two helper roles, one past event
  with a recap, one idea.
- **Exports**: `listPublicEvents({ limit })`, `getPublicEvent(slug)`, `listEventCalendarEntries()` for `/calendar.ics` (public
  events only, same privacy as the public page), calendar source (kind `event`), search, hub widget "Coming up".

### announcements

Own: `src/modules/announcements/**`, `src/app/(app)/announcements/**`, `src/app/(site)/news/**`,
`src/app/admin/announcements/**`.

- **Tables**: `announcements_posts` (slug unique, title, summary, body md, `category` news|reminder|deadline|celebration|
  safety, `audience` public|members|leaders, `status` draft|published|archived, `publish_at`, `expires_at`, pinned,
  `needs_ack`, link_url/link_label (https or in-app path), author_id, edited_by, `notified_at`, timestamps),
  `announcements_reads` (post, user, read_at, acknowledged_at, unique).
- **Members** `/announcements`: pinned first, then newest, category filter, unread dots, "Mark all as read";
  `/announcements/[slug]`: marks itself read, **I've read this** when `needs_ack`, link button, previous/next.
- **Public** `/news` and `/news/[slug]`: the club's news desk: public announcements first, then the latest blog posts
  (`listPublishedPosts`) as "Stories from members". `pageMetadata`, NewsArticle JSON-LD, RSS at `/news/feed.xml`. Never show
  reader counts or names; sign with the club name, not a person.
- **Staff** `/admin/announcements` (published / scheduled / drafts / archived with read counts), editor with live preview,
  audience, schedule date + time (club time), expiry, pin, acknowledgment, **Publish now** / **Schedule** / **Save draft**;
  detail shows how many of the audience read or acknowledged it and who hasn't acknowledged yet (staff only). The advisor
  can also **Show as site banner** (`setSetting("announcement", …)`, needs `settings.manage`) and take it down.
- **Rules.** `audience: "public"` needs `announcements.publish_public`. A post is live when `status = published`,
  `publish_at <= now` and it hasn't expired. There is no job runner: `dispatchDueAnnouncements(now)` sends the one-time
  notification for posts that became live (claim them with `update … where notified_at is null returning`), and the hub,
  `/announcements` and admin pages call it. Notify the audience once, never again on edits. Members never see drafts,
  scheduled or leaders-only posts, by list, direct link, search or notification. Audit `announcement.*`.
- **Seed**: nothing in production. Dev: one pinned members post with acknowledgment, one public post, one scheduled.
- **Exports**: `listPublicNews({ limit })`, `getPublicNews(slug)`, `getHubAnnouncements(viewer, now)` (up to 3: unread or
  pinned), `countUnreadAnnouncements(viewer, now)`, search, hub widget "Announcements".

### resources

Own: `src/modules/resources/**`, `src/app/(app)/resources/**`, `src/app/admin/resources/**`, `content/resources/**`.

- **Tables**: `resources_items` (author_id nullable for club picks, `kind` article|video|tool|template|guide|website,
  `topic` writing|speaking|civics|media|service|study, title, description, url https nullable, body md for guides and
  templates, `status` ContentStatus, flags, `featured`, `source` content|staff|member, seed_key, verified_at, helpful_count,
  save_count, edited_at, timestamps), `resources_marks` (item, user, kind save|helpful, unique), `resources_collections`
  (slug, title, description, emoji, tone, position, published) + `resources_collection_items` (collection, item, position).
- **Members** `/resources`: search, topic + kind filters, sort newest / most helpful, staff picks, collections;
  `/resources/[id]`: what it is, who it's for, external link with host name and "opens in a new tab", **Save**, **Helpful**,
  ShareButton hidden (members only), "Ask about this" → `/qa/ask?about=`; `/resources/saved`; `/resources/new` and edit
  (share a link or write a guide/template), `/resources/collections/[slug]`.
- **Rules.** Everything members share waits for approval, **always**, even when pre-moderation is off: a link can lead
  anywhere. Links must pass `safeHttpsUrl`; reject duplicates kindly (link to the existing one). `resource_shared` XP and
  `resource-sharer` on first approval. Leaders can't approve or feature their own. Report button on member items.
- **Staff** `/admin/resources` (`resources.manage`): add club picks, feature/unfeature, edit, archive (hidden), manage
  collections (create, order, publish). Member submissions are approved in `/admin/moderation`.
- **Seed** (all environments, from `content/resources/library.json`, upsert by `seed_key`, never overwrite staff edits):
  24–32 real, free, ad-light, age-appropriate resources across all six topics from public institutions and respected
  nonprofits (for example the National Archives, Library of Congress, Congress.gov, USAGov, Washington Secretary of State,
  the City of Bellevue, King County Library System, university writing centers, established media-literacy projects), plus
  6 original club-written templates or guides (speech outline, op-ed planner, meeting public-comment planner, source
  checklist, feedback guide, project one-pager) and 4 collections. **Open every URL** with web_fetch before including it,
  write your own descriptions, record `verifiedAt`, and list anything you couldn't verify in your report instead of adding it.
- **Contracts**: search; hub widget "Fresh in the library" (rail: 3 newest approved or featured).

### writing (Writing Lab)

Own: `src/modules/writing/**`, `src/app/(app)/writing/**`, `src/app/admin/writing/**` (only if you need a staff page),
`content/writing/**`. Copy the privacy model of `src/modules/speech` and the editor quality of `src/modules/blog`.

- **Tables**: `writing_prompts` (from `content/writing/prompts.json`, 50 prompts, six genres), `writing_drafts` (author,
  prompt nullable, title, genre, body md, word_count, word_target, `stage` drafting|sharing|finished, share status
  ContentStatus + flags, shared_version, `blog_post_id`, timestamps), `writing_versions` (draft, number, title, body,
  word_count, note, created_at; keep the latest 20), `writing_reviews` (draft, version number, reviewer, glow, grow,
  question, ContentStatus + flags, unique per draft + version + reviewer).
- **Pages**: `/writing` (your drafts with progress, prompt of the week by club week, drafts looking for readers, reviews
  you received), `/writing/prompts` (genre filter, search), `/writing/new` (`?prompt=`), `/writing/[draftId]` (focused editor:
  autosave with a visible state, word goal ring, prompt + tips panel, **Save a version**, compare/restore versions,
  **Ask for feedback**, **Finish**, **Send to Blog Studio** via `createBlogDraft()`), `/writing/review` and
  `/writing/review/[draftId]` (read a shared draft, give glow / grow / one question).
- **Rules.** Drafts are private to the author. Asking for feedback freezes a version and makes it UGC visible to members
  (screened, moderated, ReportButton); taking it back hides it again. Reviews are visible to the author, the reviewer and
  moderators once published; authors never review themselves; no public scores. `content.post` to share or review.
  Rewards `writing_submitted` (first published share of a draft), `peer_review`, badge `first-draft`, and `feedback-giver` at
  five reviews (count speech feedback too, as speech does).
- **Contracts**: moderation sources, search (your own drafts + published shared drafts + prompts), hub widget "On your
  desk" (rail).

### learn upgrade (courses for everyone)

Own: `src/modules/learn/**`, `src/app/(app)/learn/**`, `src/app/(site)/courses/**`, `src/app/(site)/certificates/**`.
Existing behavior, tests and `e2e/m2.spec.ts` must keep passing (don't rename existing buttons or headings).

- **Public catalog** `/courses` (site shell): every published course with pillar filter, level, lessons, minutes;
  `/courses/[courseSlug]`: what you'll learn, lesson outline, who it's for, sources, Course JSON-LD, sign-in / how-to-join
  buttons (members get "Open the course"); `/courses/[courseSlug]/preview`: the first lesson, reading only (no checks, no
  answers in the HTML). Never any member data.
- **Certificates**: when a course is complete, `/learn/[courseSlug]/certificate` shows a printable landscape certificate
  (display name, course, date, club, advisor name from `CLUB`, certificate code). Add a nullable unique `certificate_code`
  to `learn_course_completions` (`shortCode(8)` shown as `CV-XXXX-XXXX`), filled in on completion or on first view for older
  rows. `/certificates/[code]` (public) confirms only "valid, <course>, <date>": no name. Unknown codes get a kind
  not-found page; rate-limit lookups by IP.
- **Notes**: `learn_notes` (user, lesson, body ≤ 5000, updated_at, unique): a notes panel on the lesson page with debounced
  autosave; `/learn/notes` lists them by course with search. Only the member can ever read them (no staff view).
- **My learning** `/learn/progress`: totals (lessons, minutes, courses, certificates), per-course progress, the last 8
  weeks of lessons (accessible bar chart), recent notes. TabNav on `/learn`: Courses, My learning, Notes.
- **Lesson page**: "On this page" table of contents (`extractHeadings` + `<Markdown headingIds>`), reading progress bar,
  previous/next lesson, "Ask about this lesson" → `/qa/ask?about=…&tag=…`, "Practice this topic" → the matching published
  quiz (a small map from course seed key to quiz slug), and after the last lesson a "Course complete" card with the
  certificate. Print-friendly lesson.
- **Exports**: `listPublicCourses()`, `getPublicCourse(slug)`, `getLearningProgress(userId)` (private; used by the hub).
