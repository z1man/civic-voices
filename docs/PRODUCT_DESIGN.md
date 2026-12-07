# Civic Voices — Product & System Design

> **Summary:** Civic Voices is the website platform for a student club at BASIS Independent Bellevue (grades 6–11).
> The public site introduces the club, its meeting schedule and its blog. The members area (sign-up by invite code)
> offers courses, practice quizzes and a daily challenge, live quizzes (Kahoot-style), a Speech Studio (timing lights,
> impromptu topic cards, feedback), a Writing Lab, a forum, Q&A, meetings (RSVP, check-in, minutes), volunteering
> (opportunities and verified hours), a yearbook with class and alumni pages, and farming, cooking and arcade mini-games.
> Because most members are minors, sign-up is by invite code only. The site:
> - collects no student emails or photos;
> - has no private messages;
> - moderates content;
> - requires parental consent for members under 13;
> - keeps learning progress private;
> - makes leaderboards opt-in.
>
> Stack: Next.js 16 + Postgres + Better Auth, deployed on Azure Container Apps (Central US). Project status and how to
> resume work: [`PROJECT_PLAN.md`](./PROJECT_PLAN.md).

Related docs: [`ARCHITECTURE.md`](./ARCHITECTURE.md) (technical contracts & services) ·
[`DESIGN.md`](./DESIGN.md) (visual design system & components) · [`PROJECT_PLAN.md`](./PROJECT_PLAN.md)
(status, roadmap, runbook) · [`../AGENTS.md`](../AGENTS.md) (rules for coding agents) ·
[`../content/README.md`](../content/README.md) (content formats).

---

## 1. Vision

Civic Voices helps students build confidence in **writing, public speaking, and community engagement**.
The platform extends the weekly club meeting (Tuesdays 4:20–5:20 PM, Jan 5 – May 25, 2027, BASIS Independent
Bellevue) into a safe, joyful online home where members **learn, practice, discuss, serve, and play** together.

### Goals

1. Give the public (students, parents, guests) a clear, inviting picture of the club and how to join.
2. Give members a single hub for everything the club does between meetings.
3. Make practice fun: short lessons, quizzes, speech tools, and games with healthy rewards.
4. Keep minors safe and their data minimal by design.
5. Let the advisor and student leaders run the club easily (meetings, attendance, moderation, invites).
6. Be maintainable by a small team: conventional stack, documented modules, CI/CD, low cost.

### Non-goals (deliberately excluded)

- Direct messages between users · student photo/audio/video uploads · collecting student emails
- Public rankings of minors (leaderboards are opt-in and members-only) · ads, tracking, third-party scripts
- Live video meetings (link to the school's approved tool instead)

---

## 2. Audiences & roles

| Role | Who | Can do |
| --- | --- | --- |
| Visitor | Students, parents, guests | Read public pages and the blog |
| `guest` | Parents, guest speakers (invite) | Read-only members area, learn, play (no rewards, no posting) |
| `member` | Students | Learn, practice, post (moderated), RSVP/check in, log speeches & volunteer hours, play |
| `alumni` | Graduated members | Like members; yearbook alumni section |
| `leader` | Student leaders | + moderate, manage meetings & attendance, host live quizzes, publish blog, edit courses/quizzes |
| `admin` | Advisor / site owner | Everything: users, invites, consent, settings, audit, volunteer-hour approval |

Under-13 members start with `consentStatus = pending`: they can read, learn, and play, but cannot post until the
advisor confirms parent/guardian permission.

---

## 3. Feature map

| Area | Module | Route(s) | Priority | Summary |
| --- | --- | --- | --- | --- |
| Public | `site` | `/`, `/about`, `/schedule`, `/join`, `/faq`, `/guidelines`, `/privacy` | P0 | Premium editorial landing, club facts, schedule, safety promise, how to join |
| Public | `blog` | `/blog`, `/blog/[slug]`, `/studio/blog`, `/admin/blog` | P0 | Club news; members draft → leader/advisor review → publish |
| Accounts | foundation | `/signup?code=`, `/login`, `/change-password` | P0 | Invite-code sign-up, username login, advisor-assisted resets |
| Home | `hub` | `/hub`, `/hub/achievements`, `/hub/notifications`, `/hub/settings`, `/u/[username]` | P0 | Personal dashboard, badges, notifications, profile & avatar |
| Learn | `learn` | `/learn/**`, `/admin/courses` | P0 | 6 courses (speaking, persuasive & technical writing, local government, media literacy, service) with progress |
| Learn | `practice` | `/practice/**`, `/admin/quizzes` | P0 | Quiz library, instant feedback, daily challenge, history, quiz builder |
| Learn | `live` | `/live/**` | P1 | Kahoot-style live quiz for meetings (PIN join, speed scoring, podium) |
| Learn | `speech` | `/speech/**` | P0 | Timing-light timer, Table Topics deck, speech log, rubric peer feedback |
| Learn | `writing` | `/writing/**` | P1 | Prompts, drafts with versions, peer review, submit to blog |
| Community | `forum` | `/forum/**` | P1 | Categories, threads, replies, reactions, pin/lock, moderation |
| Community | `qa` | `/qa/**` | P0 | Questions, answers, helpful votes, accepted answer, "ask the advisor" |
| Community | `yearbook` | `/yearbook/**` | P2 | Yearbook: class pages, member entries, moderated signatures, alumni |
| Club | `meetings` | `/meetings/**`, `/admin/meetings`, `/calendar.ics` | P0 | 21 scheduled meetings, agenda/minutes, RSVP, code/QR check-in, attendance export |
| Club | `volunteer` | `/volunteer/**`, `/admin/volunteer` | P1 | Verified Bellevue opportunities, hours log, advisor approval, service summary |
| Play | `farm` | `/farm/**` | P1 | Farming: real-time crops, watering, harvest, shop, help classmates' farms |
| Play | `kitchen` | `/kitchen/**` | P1 | Cooking: recipes from harvest + pantry, cooking mini-game, orders board |
| Play | `arcade` | `/arcade/**` | P1 | 10 games: 2048, Minesweeper, Sudoku, Memory, Civicle, Snake, Blocks, Breakout, Typing Sprint, Gomoku |
| Admin | `admin` | `/admin/**` | P0 | Overview, members (roles/consent/resets/bans), invites (+QR cards), moderation queue, reports, settings, audit |
| Home | `feedback` | `/feedback/**`, `/admin/feedback/**`, `/api/agent/**` | P0 | Private member feedback (topbar button), advisor + AI dev assistant replies, blog-style "You said, we did" updates |

---

## 4. Key user journeys

1. **Join** — Ms. Liu creates an invite code (`/admin/invites`, printable card with QR) → student opens
   `/signup?code=…` → picks username, display name ("First name + last initial"), grade, age question, avatar,
   accepts guidelines → lands on `/hub?welcome=1` with a short tour. Under-13 → consent pending banner.
2. **Meeting day** — Hub shows the next meeting with RSVP → leader opens check-in on `/admin/meetings`
   (big code + QR on the projector) → members check in at `/meetings/check-in` → XP + attendance recorded →
   leader runs a **Live Quiz** and the **speech timer** in fullscreen → minutes posted afterwards.
3. **Learn & practice** — `/learn` path → lesson with "check your understanding" → mark complete (XP, coins) →
   related quiz in `/practice` → daily challenge streak (weekly, forgiving).
4. **Speak** — Draw a Table Topic → timer with green/yellow/red lights → log the speech → classmates leave
   rubric feedback (glow / grow), visible only to speaker, reviewer, and moderators.
5. **Discuss** — Ask in `/qa` or start a forum thread → word filter + pre-moderation → moderators approve in
   `/admin/moderation` → replies notify the author → helpful answers earn XP and badges.
6. **Serve** — Browse verified opportunities → log hours → advisor approves → service summary page for records.
7. **Play** — Plant crops (real-time growth) → water/help classmates → harvest → cook dishes in the kitchen →
   fill orders for coins → spend coins on seeds and pantry items. Arcade games award small capped XP.
8. **Moderate** — Reports and pending items appear in one queue; every action is audited.
9. **Give feedback** — Press **Feedback** on any members page → pick bug / idea / content / other, write a message
   (page and device details attached unless the member switches them off) → the advisor and the AI dev assistant read it in
   `/admin/feedback` (the assistant via its API), reply, and move it through Seen → Planned → In progress → Done →
   the member is notified at each step → when it ships, an update on `/feedback/updates` thanks them privately.

---

## 5. Engagement economy (healthy gamification)

- **XP** → levels (L1 0, L2 100, L3 300, L4 600, L5 1000 … `50·n·(n−1)`). **Coins** → farm seeds, pantry, kitchen.
- Rewards are defined centrally (`REWARDS` in `src/lib/economy.ts`) with **daily caps** to prevent grinding.
- **Badges** (~30) celebrate milestones across every module; notifications on award.
- **Streaks are weekly and forgiving** (one missed week does not reset). No punishments, no loss mechanics.
- **Leaderboards are opt-in** (default off) and members-only; prefer **club goals** (cooperative progress).
- Guests don't earn rewards. Scores are validated server-side (bounds + rate limits).
- Farm/kitchen loop: seeds (coins) → crops (time) → dishes (skill mini-game) → orders (coins/XP).

---

## 6. Safety & privacy design (minors)

| Risk | Design response |
| --- | --- |
| Unknown adults joining | Invite-only codes (role, max uses, expiry, revocable); registration switch |
| Personal data | No student email (placeholder addresses), no photos/uploads, display names, generated avatars |
| Harmful content | Word filter + PII detection, pre-moderation for members (setting), report button on all UGC, moderator queue, audit log |
| Private contact | **No direct messages**; all discussion is in moderated, members-only spaces. Feedback threads are member ↔ club team only: every admin sees them, members never see each other's, and team actions are audited |
| AI assistance | The AI dev assistant reads feedback through a token API with authors pseudonymized (no names/usernames); its replies are labeled and admins can hide them; the form and privacy notice say an AI reads feedback |
| Under-13 users | Age question at sign-up; posting gated until advisor confirms parent consent |
| Pressure/competition | Private progress, opt-in leaderboards, weekly forgiving streaks |
| Account recovery | Advisor resets to a temporary password; user must change it on next sign-in |
| Data rights | Advisor can delete an account (cascade); privacy notice explains data practices |
| Security | Server-side authorization on every action, zod validation, rate limits, CSP + security headers, secrets only in Azure |

Open item: the club/school should review the privacy notice, consent process, and moderation plan (COPPA,
Washington SUPER Act applicability) before launch to students.

---

## 7. Experience & visual design

"Editorial civic studio" — confident, welcoming, student-led. Warm paper background (`#F7F5EF`), ink
(`#10283F`), teal (`#146A6D`), coral (`#E86C55`); Fraunces display + Public Sans UI; speech-bracket motifs,
numbered chapter labels, highlighter underlines; Fluent Emoji 3D art (MIT) for playful areas; light/dark modes;
WCAG 2.2 AA. References: Civics Unplugged, Generation Citizen, iCivics, 826 National, GitHub Discussions,
Khan Academy, Duolingo, Luma, Linear. Full system: [`DESIGN.md`](./DESIGN.md).

---

## 8. System architecture

```mermaid
flowchart LR
  subgraph Browser
    U[Students / Parents / Advisor]
  end
  subgraph Azure["Azure (Central US)"]
    CA["Container App ca-civic-voices<br/>Next.js 16 standalone<br/>migrate + seed on start"]
    PG[("PostgreSQL Flexible Server<br/>B1ms · PG 17")]
  end
  subgraph AzureW3["Azure (West US 3)"]
    ACR[("Container Registry")]
    LA[("Log Analytics")]
  end
  GH["GitHub z1man/civic-voices<br/>Actions: verify → build → deploy (OIDC)"]
  U -- HTTPS --> CA
  CA -- TLS --> PG
  GH -- push image --> ACR
  GH -- az containerapp update --> CA
  CA -- pull (managed identity) --> ACR
  CA -- logs --> LA
```

- **App**: Next.js 16 App Router (React 19, Turbopack, `cacheComponents` off), Tailwind v4, shadcn/ui.
- **Data**: PostgreSQL via Drizzle ORM; every module owns `<module>_*` tables; migrations generated with
  drizzle-kit and applied at container start under an advisory lock.
- **Auth**: Better Auth (username + admin plugins), invite-code sign-up, 30-day sessions.
- **Real-time**: short polling backed by the DB (live quiz) — works with multiple replicas.
- **Delivery**: GitHub Actions (lint, typecheck, unit/DB tests, migrate+seed, build, Playwright e2e) → Docker
  image → ACR → Container Apps revision → health smoke test.
- **Infra as code**: [`infra/main.bicep`](../infra/main.bicep).
- **Short link**: `https://civicvoices.azurewebsites.net` (App Service F1, West US 3) answers every request with a
  302 to the Container App and keeps the path and query. Source and update steps: [`infra/short-link/`](../infra/short-link/README.md).

Details and service APIs: [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## 9. Content strategy

All learning and game content lives in [`content/`](../content) as Markdown/JSON and is loaded by module seeds:
courses & lessons, quiz banks (with sources for factual questions), speech timing presets, 150 Table Topics,
evaluation rubric, 50 writing prompts, Civicle words, public-domain typing passages, and verified Bellevue
volunteer opportunities. Content must be original, accurate, age-appropriate, non-partisan, and English.
Club facts (schedule, advisor, leader) live only in [`src/config/club.ts`](../src/config/club.ts).

---

## 10. Decision log (ADR-lite)

| # | Decision | Why | Date |
| --- | --- | --- | --- |
| 1 | Full-stack Next.js 16 instead of a static site | Owner asked for quizzes, forum, Q&A, courses, meetings, games → needs accounts + DB | 2026-12-04 |
| 2 | `cacheComponents` **off** | Members area is per-user/request-time; avoids Suspense/prerender errors across ~17 parallel agents | 2026-12-04 |
| 3 | Better Auth + invite codes + placeholder emails | Minors: no email needed; server-controlled sign-up; roles via admin plugin | 2026-12-04 |
| 4 | PostgreSQL + Drizzle; PGlite for tests | Relational data, typed schema per module, fast isolated tests | 2026-12-04 |
| 5 | Azure Container Apps + PostgreSQL Flexible B1ms | Conventional Docker deploy, low cost; owner's Azure subscription | 2026-12-04 |
| 6 | Region **Central US** for app + DB | B1ms is `SkuNotAvailable` for this VS subscription in westus2/westus3/westus | 2026-12-04 |
| 7 | Azure Container Registry (Basic) instead of GHCR | GHCR packages default to private; ACR + managed identity is reliable | 2026-12-04 |
| 8 | GitHub Actions → Azure via OIDC | No long-lived Azure secrets in GitHub | 2026-12-04 |
| 9 | Parallel agents in one working tree with module ownership + locks | Low RAM/disk vs. worktrees; registries/stubs pre-created to avoid conflicts | 2026-12-04 |
| 10 | Pin exact package versions; normalize lockfile URLs | Local npm proxy's `latest` tags can be prereleases; CI must use registry.npmjs.org | 2026-12-04 |
| 11 | Fluent Emoji 3D (MIT) for art; no stock photos | Consistent premium look, license-clean, no student photos | 2026-12-04 |
| 12 | English UI | U.S. school club audience | 2026-12-04 |
| 13 | Practice attempts freeze a question snapshot; grading is server-side; answers and explanations are returned only after each answer | Later quiz edits never change saved results; answer keys never reach the client early | 2026-12-05 |
| 14 | Daily challenge keyed to the Pacific club day | One shared pick per club day; finishing an earlier day's challenge late never back-fills today's bonus | 2026-12-05 |
| 15 | Speech feedback is invitation-scoped (up to 5 revocable reviewers per log) and moderated | Peer feedback without a public feed or direct messages; reviewers see only their own review | 2026-12-05 |
| 16 | Live Quiz uses DB-backed short polling, server-timed rounds and role-specific payloads | Multi-replica safe without websockets; players never receive answers before the reveal or the host's roster | 2026-12-05 |
| 17 | Free short link: App Service F1 redirect (`civicvoices.azurewebsites.net`, West US 3) | Shorter URL at no cost while a custom domain is undecided; Central US has no F1 quota | 2026-12-05 |
| 18 | The owner's main Copilot session is the integrator: it runs the dev server, builds, migrations, commits, pushes and deploy checks | Owner asked not to wait for manual steps; module sub-agents keep the AGENTS.md limits | 2026-12-05 |
| 19 | Rehearse each schema release on a fresh `civic_ci` DB with the bundled container scripts before pushing | The container applies migrations and seeds at start; a bad migration or seed would block the new revision | 2026-12-05 |
| 20 | Feedback is private (author + admins + AI agent) with admin-curated "You said, we did" updates; shipped as M2.5 before M3 | Owner choice: a feedback loop for M3 acceptance without a public, moderated board | 2026-12-06 |
| 21 | AI dev assistant replies publish immediately, labeled, hideable by admins; AI update posts stay drafts | Owner choice: fast answers; members always know when an AI wrote something; public posts keep human review | 2026-12-06 |
| 22 | The AI agent uses a bearer-token API (server keeps only the SHA-256) + `npm run feedback` CLI; authors are pseudonymized; nothing syncs to GitHub Issues | Works with a locked-down DB (no direct DB access), keeps minors' identities out of AI prompts; the repo is public | 2026-12-06 |
| 23 | Meetings live in the DB (seeded from `CLUB.schedule`, staff edits never overwritten); check-in by a 6-character code + QR during a 15–60 min window on the meeting day; RSVPs/attendance private (members see anonymous counts) | Real cancellations/special meetings without code changes; no location tracking or photos; attendance rewards can't be farmed | 2026-12-06 |
| 24 | Blog posts need editorial review (`/admin/blog`) before going public, show the display name only, have no comments, and writers can ask for a takedown; student leaders never review their own posts | The blog is the only public student writing; minors' names stay minimal and they keep control of what's online | 2026-12-06 |
| 25 | Volunteer hours are self-logged, private to the member and the advisor (leaders don't see them), approved by an admin who isn't the logger; the only shared number is the anonymous club total | Service records matter for school/awards, so a trusted adult verifies them; no comparison between students | 2026-12-06 |
| 26 | M4 "Play" (farm, kitchen, arcade games, leaderboards, club goals) is on hold; nothing starts until the owner asks | Owner choice after M3 shipped | 2026-12-06 |

---

## 11. Open questions

1. School-calendar **excluded meeting dates** (spring break, holidays) — add to `CLUB.schedule.excludedDates`
   (since M3 the advisor can also cancel a single meeting with a reason in `/admin/meetings`; members who RSVP'd are notified).
2. School review of privacy notice / parental-consent process; who confirms consent (advisor).
3. Custom domain (e.g. `civicvoices.org`) and whether to move to a paid (non-dev/test) Azure subscription.
   Interim: the free short link `https://civicvoices.azurewebsites.net` (decision 17).
4. Additional student leaders and their roles; guest speaker profiles (only with permission).
5. Whether to enable Azure AI Content Safety (F0, 5k records/month) in addition to the word filter.
