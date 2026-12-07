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

## M5 — writing · yearbook · polish

- **writing**: prompts (`content/writing/prompts.json`), drafts + versions, peer review rubric, advisor feedback,
  submit to blog via `createBlogDraft()`.
- **yearbook** (class pages and alumni book): class-year pages, member entries, moderated signatures, alumni section.
- Hub widgets for all modules, security review, accessibility & performance passes.
