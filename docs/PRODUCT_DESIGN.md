# Civic Voices — Product & System Design

> **Summary:** Civic Voices is the website platform for a student club at BASIS Independent Bellevue (grades 6–11).
> The public site introduces the club, its courses, events, news, meeting schedule and blog. The members area (sign-up by
> invite code) is where students attend classes (live sessions, materials, assignments, grades), take self-paced courses
> with certificates, practice (quizzes, daily challenge, live quizzes, Speech Studio, Writing Lab), share (forum, Q&A,
> resource library) and take part (announcements, calendar, meetings, events, volunteering). A yearbook and farming,
> cooking and arcade mini-games are planned. Because most members are minors, sign-up is by invite code only. The site:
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

Civic Voices helps students build confidence in **public speaking, critical thinking, and community engagement**. Its four pillars
are **Speak, Think, Connect, Serve**; writing is practical (speeches, op-eds, letters) and part of all four.
The platform extends the weekly club meeting (Tuesdays 4:20–5:20 PM, Jan 5 – May 25, 2027, BASIS Independent
Bellevue) into a safe, professional online home where members **learn, attend class, share, organize and serve** together.

### Goals

1. Give the public (students, parents, guests) a clear, inviting picture of the club and how to join.
2. Give members a single hub for everything the club does between meetings.
3. Teach well online: classes with live sessions and assignments, short self-paced lessons, quizzes, speech and writing
   tools, with healthy rewards (and games later).
4. Keep minors safe and their data minimal by design.
5. Let the advisor and student leaders run the club easily (classes, announcements, events, meetings, attendance,
   moderation, invites) and see how it is going.
6. Be maintainable by a small team: conventional stack, documented modules, CI/CD, low cost.

### Non-goals (deliberately excluded)

- Direct messages between users · student photo/audio/video uploads · collecting student emails
- Public rankings of minors (leaderboards are opt-in and members-only) · ads, tracking, third-party scripts
- Live video in the app (classes and events link to the school's approved meeting tool instead)

---

## 2. Audiences & roles

| Role | Who | Can do |
| --- | --- | --- |
| Visitor | Students, parents, guests | Read public pages: courses (with a free first lesson), events, news, blog; check a certificate |
| `guest` | Parents, guest speakers (invite) | Read-only members area, learn, play (no rewards, no posting) |
| `member` | Students | Attend classes, learn, practice, write, post and share (moderated), sign up for events, RSVP/check in, log speeches & volunteer hours |
| `alumni` | Graduated members | Like members; yearbook alumni section |
| `leader` | Student leaders | + run the classes they teach, announce to members, plan members' events, curate resources, moderate, manage meetings & attendance, host live quizzes, publish blog, edit courses/quizzes |
| `admin` | Advisor / site owner | Everything: every class, public news and events, insights, users, invites, consent, settings, audit, volunteer-hour approval |

Under-13 members start with `consentStatus = pending`: they can read, learn, and play, but cannot post until the
advisor confirms parent/guardian permission.

---

## 3. Feature map

| Area | Module | Route(s) | Priority | Summary |
| --- | --- | --- | --- | --- |
| Public | `site` | `/`, `/about`, `/schedule`, `/join`, `/faq`, `/guidelines`, `/privacy` | P0 | Premium editorial landing, club facts, schedule, safety promise, how to join |
| Public | `blog` | `/blog`, `/blog/[slug]`, `/studio/blog`, `/admin/blog` | P0 | Club news; members draft → leader/advisor review → publish |
| Public | `guide` | `/guide/**` | P0 | User guide for visitors and families, students, student leaders and the advisor: short tasks with numbered steps and screenshots, search, printable chapters. A browser carries out every task in it |
| Accounts | foundation | `/signup?code=`, `/login`, `/change-password` | P0 | Invite-code sign-up, username login, advisor-assisted resets |
| Home | `hub` | `/hub`, `/hub/achievements`, `/hub/notifications`, `/hub/settings`, `/hub/help`, `/u/[username]` | P0 | Personal dashboard (what's next first), badges, notifications, profile & avatar, help center by role |
| Home | `calendar` | `/hub/calendar` | P0 | Meetings, own classes, due dates and events in one calendar; feeds "Your week" on the hub |
| Home | `announcements` | `/announcements/**`, `/news/**`, `/admin/announcements/**` | P0 | Official club news: audiences, scheduling, expiry, pin, "I've read this", site banner; public news desk with RSS |
| Home | `search` | `/search`, Ctrl/⌘ K | P0 | One search over everything the member may open, plus pages, help and quick actions |
| Learn | `classes` | `/classes/**`, `/admin/classes/**` | P0 | Teacher-led classes: enrollment by code, live sessions with an online room, attendance, materials, assignments, grading, gradebook |
| Learn | `learn` | `/learn/**`, `/courses/**`, `/certificates/**`, `/admin/courses` | P0 | 6 self-paced courses with progress, notes and printable certificates; public catalog with a free first lesson; certificate check by code |
| Learn | `practice` | `/practice/**`, `/admin/quizzes` | P0 | Quiz library, instant feedback, daily challenge, history, quiz builder |
| Learn | `live` | `/live/**` | P1 | Kahoot-style live quiz for meetings (PIN join, speed scoring, podium) |
| Learn | `speech` | `/speech/**` | P0 | Timing-light timer, Table Topics deck, speech log, rubric peer feedback |
| Learn | `writing` | `/writing/**` | P1 | Prompts, private drafts with versions, moderated peer feedback on a shared version, send to the blog |
| Community | `forum` | `/forum/**` | P1 | Categories, threads, replies, reactions, pin/lock, moderation |
| Community | `qa` | `/qa/**` | P0 | Questions, answers, helpful votes, accepted answer, "ask the advisor" |
| Community | `resources` | `/resources/**`, `/admin/resources/**` | P1 | Library of checked links, guides and templates: collections, club picks, member shares (always approved first), save and helpful marks |
| Community | `yearbook` | `/yearbook/**` | P2 | Planned. Yearbook: class pages, member entries, moderated signatures, alumni |
| Club | `meetings` | `/meetings/**`, `/admin/meetings`, `/calendar.ics` | P0 | 18 planned meetings in five units with agendas, minutes, RSVP, code/QR check-in, attendance export |
| Club | `events` | `/hub/events/**`, `/events/**`, `/admin/events/**` | P0 | Workshops, talks, projects and trips: sign-up with waitlist, helper roles, check-in, reminders, recaps, event ideas with votes; public pages for open events |
| Club | `volunteer` | `/volunteer/**`, `/admin/volunteer` | P1 | Verified Bellevue opportunities, hours log, advisor approval, service summary |
| Play | `farm` | `/farm/**` | On hold | Farming: real-time crops, watering, harvest, shop, help classmates' farms |
| Play | `kitchen` | `/kitchen/**` | On hold | Cooking: recipes from harvest + pantry, cooking mini-game, orders board |
| Play | `arcade` | `/arcade/**` | On hold | 10 games: 2048, Minesweeper, Sudoku, Memory, Civicle, Snake, Blocks, Breakout, Typing Sprint, Gomoku |
| Admin | `admin` | `/admin/**` | P0 | Overview with to-dos, members (roles/consent/resets/bans), invites (+QR cards), moderation queue, reports, settings, audit |
| Admin | `insights` | `/admin/insights` | P1 | Participation, attendance, learning and class trends without naming students; audited member report (CSV) |
| Home | `feedback` | `/feedback/**`, `/admin/feedback/**`, `/api/agent/**` | P0 | Private member feedback (topbar button), advisor + AI dev assistant replies, blog-style "You said, we did" updates |

---

## 4. Key user journeys

1. **Join** — Ms. Liu creates an invite code (`/admin/invites`, printable card with QR) → student opens
   `/signup?code=…` → picks username, display name ("First name + last initial"), grade, age question, avatar,
   accepts guidelines → lands on `/hub?welcome=1` with a short tour. Under-13 → consent pending banner.
2. **Meeting day** — Hub shows the next meeting with RSVP → leader opens check-in on `/admin/meetings`
   (big code + QR on the projector) → members check in at `/meetings/check-in` → XP + attendance recorded →
   leader runs a **Live Quiz** and the **speech timer** in fullscreen → minutes posted afterwards.
3. **Attend class** — A leader creates a class (optionally following a course), shares its code or QR → students join →
   the calendar and hub show the next session and due dates → **Join class** opens the teacher's room 15 minutes before
   the start → the teacher marks attendance and posts a recap → students turn in assignments (autosaved) → the teacher
   grades privately and returns the work → grades stay between the student and that class's teachers.
4. **Learn & practice** — `/courses` (public) or `/learn` → lesson with "check your understanding" and private notes →
   mark complete (XP) → certificate at the end → related quiz in `/practice` → daily challenge streak (weekly, forgiving).
5. **Publish information** — A leader writes an announcement, picks the audience, publishes or schedules it → members see it
   on the hub, get one notification, and confirm "I've read this" when asked → the advisor can also publish it on the
   public news page or as a site banner.
6. **Organize an activity** — A member suggests an event, others vote → a leader plans it (time, place, spots, helper
   roles) and publishes → members sign up or join the waitlist → reminder → check-in with a code or QR → recap.
7. **Speak** — Draw a Table Topic → timer with green/yellow/red lights → log the speech → classmates leave
   rubric feedback (glow / grow), visible only to speaker, reviewer, and moderators.
8. **Write** — Pick a prompt or start free → private draft with autosave and versions → **Ask for feedback** shares one
   frozen version after approval → classmates leave a glow, a grow and a question → revise → send it to the blog.
9. **Discuss and share** — Ask in `/qa` or start a forum thread → word filter + pre-moderation → moderators approve in
   `/admin/moderation` → replies notify the author → helpful answers earn XP and badges. Useful links and guides go into
   the resource library after a moderator has checked them.
10. **Serve** — Browse verified opportunities → log hours → advisor approves → service summary page for records.
11. **Play** (on hold) — Plant crops (real-time growth) → water/help classmates → harvest → cook dishes in the kitchen →
   fill orders for coins → spend coins on seeds and pantry items. Arcade games award small capped XP.
12. **Moderate** — Reports and pending items appear in one queue with the full text; an approval only counts for the text the
   moderator read; every action is audited.
13. **Give feedback** — Press **Feedback** on any members page → pick bug / idea / content / other, write a message
   (page and device details attached unless the member switches them off) → the advisor and the AI dev assistant read it in
   `/admin/feedback` (the assistant via its API), reply, and move it through Seen → Planned → In progress → Done →
   the member is notified at each step → when it ships, an update on `/feedback/updates` thanks them privately.

---

## 5. Engagement economy (healthy gamification)

- **XP** → levels (L1 0, L2 100, L3 300, L4 600, L5 1000 … `50·n·(n−1)`). **Coins** → farm seeds, pantry, kitchen; they
  accrue in the ledger but stay hidden in the UI until those games ship.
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
| Harmful content | Word filter + PII detection, pre-moderation for members (setting), report button on all UGC (a report keeps the reported words until it is closed), moderator queue, audit log. A moderator approves exactly the text they read, and an edit never brings hidden text back |
| Private contact | **No direct messages**; all discussion is in moderated, members-only spaces. Feedback threads are member ↔ club team only: every admin sees them, members never see each other's, and team actions are audited |
| AI assistance | The AI dev assistant reads feedback through a token API with authors pseudonymized (no names/usernames); its replies are labeled and admins can hide them; the form and privacy notice say an AI reads feedback |
| Links to other sites | Only https links; the host is shown and they open in a new tab; links shared by members always wait for approval; online rooms are shown only to the class or to people signed up, shortly before the start |
| Grades and class work | Only the student, that class's teachers and the advisor; other leaders and classmates never see them; a grade can't be saved over a newer version of the work |
| Public pages | Courses, public events and news name no student: events show spots left (never who signed up) and the place only when staff chose to, news is signed by the club, and the certificate check shows no name |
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
- **Auth**: Better Auth (username + admin plugins), invite-code sign-up; people stay signed in for 30 days after their last visit (`keepSignedIn`).
- **Real-time**: short polling backed by the DB (live quiz) — works with multiple replicas.
- **Cross-module features** read small per-module contracts: `searchSources` (site search), `calendarSource` (calendar and
  "Your week"), `moderationSources` (queue and reports), hub widgets. Each source applies its module's own visibility rules.
- **No job runner**: scheduled announcements go live by time in the query; the next page view sends their notification once.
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
evaluation rubric, writing prompts, a resource library of checked links plus original club guides, the agenda of every meeting, and verified Bellevue
volunteer opportunities (Civicle words and typing passages wait on a branch for the games). The user guide lives in
`src/modules/guide/content`; its pictures are taken by the same browser runs that prove its steps. Content must be original, accurate, age-appropriate, non-partisan, and English.
Club facts (schedule, advisor, leader) live only in [`src/config/club.ts`](../src/config/club.ts), the plan of the term in
[`src/config/term-plan.ts`](../src/config/term-plan.ts).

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
| 27 | M6 "learning platform" comes next: classes, events, announcements/news, resources, Writing Lab, public courses with certificates, search, calendar, insights, help | Owner asked for a mature, professional site for online learning, attending class, publishing information, organizing activities and sharing | 2026-12-24 |
| 28 | Menus, hub, home page and achievements only show modules in `LIVE_MODULES`; coins are hidden until the games ship | "Coming soon" tiles and a currency without a use made the site look unfinished | 2026-12-24 |
| 29 | A class is a teacher-led layer on top of courses; leaders manage only the classes they teach; grading is tied to the attempt the teacher read | Student leaders teach peers, so grades need tighter limits than the rest of the console | 2026-12-24 |
| 30 | Online sessions link to an external meeting room (https), shown only to the class or to people signed up, from 15 minutes before the start | No video of minors in the app; the school's approved tool handles calls | 2026-12-24 |
| 31 | Public news and public events need the advisor (`announcements.publish_public`); leaders publish to members | Public posts are official statements of the club | 2026-12-24 |
| 32 | Scheduled announcements go live by time; the next page view claims and sends the one-time notification | No job runner to operate for a small club | 2026-12-24 |
| 33 | Resources shared by members always wait for approval, even when pre-moderation is off | A link can lead anywhere and can change | 2026-12-24 |
| 34 | Moderation approvals carry the version of the text that was read | An edit between reading and approving could go live unseen | 2026-12-24 |
| 35 | Certificates have a public check page that confirms course and date but never shows the name | Proof for schools without publishing a minor's achievements | 2026-12-24 |
| 36 | Search, calendar and "Your week" read per-module sources that apply their own visibility | One place to look without copying data or access rules | 2026-12-24 |
| 37 | Insights show club totals without naming students; the per-member report is a separate, audited download | The advisor needs trends and records, not a ranking of children | 2026-12-24 |
| 38 | Liveness probe without the database (`/api/health/live`); readiness keeps checking it | A database blip shouldn't restart the app | 2026-12-24 |
| 39 | Leaders publish courses to members; only the advisor puts a course on the public website (`learn_courses.public_listed`) | A public course is club publicity like news and events, and its first lesson is readable by anyone | 2026-12-24 |
| 40 | A report keeps a copy of what was reported until it is closed; authors can always delete their own posts | Deleting or editing can't hide harm from moderators, and nobody learns from a refused deletion that they were reported | 2026-12-24 |
| 41 | The due date is for the first version of class work; returned work can be revised afterwards | Teachers usually return work after the due date, and revising is the point of feedback | 2026-12-24 |
| 42 | Neither an edit nor deleting and writing again publishes text that was hidden, not approved or waiting; only a moderator does | Editing twice used to bring hidden text back without anyone reading it | 2026-12-24 |
| 43 | Student leaders don't decide about feedback on their own work or reports about it | Otherwise a leader could read or remove criticism of their own speech or draft | 2026-12-24 |
| 44 | When the advisor pauses or deletes an account or changes its role or parental consent, modules react through account hooks after the change is saved | Event spots are freed and scheduled posts stop, and a failing module never blocks a pause or a deletion | 2026-12-24 |
| 45 | On a public course, only the advisor changes what visitors read (details, published lessons). Leaders can still work on drafts and take things down; without its first lesson the course leaves the website | Otherwise an edit would put text on the internet that no second person has read | 2026-12-24 |
| 46 | Text is never overwritten by an older tab, another device or another person: the later save is refused and both versions stay available | Losing an essay costs more than one extra question | 2026-12-24 |
| 47 | A lost connection, an ended session or a page from before a release is a message in the form, never the error page | School Wi-Fi drops, computers are shared, and releases happen while tabs are open | 2026-12-24 |
| 48 | The user guide is part of the website, open to everyone, with one chapter per role. Every step in it is carried out in a browser (`npm run guide`), and a test fails when a button it names no longer exists | The owner asked for a manual people can rely on. One written from memory is wrong as soon as a label changes | 2026-12-24 |
| 49 | Leaving a page with longer text that isn't saved asks first, everywhere in the members' area and the console | The guide had to warn about losing text in ten places. A site that asks is better than a manual that warns | 2026-12-24 |
| 50 | Deleting an account removes what the person wrote as a member. What they made for the club (classes, courses, quizzes, events, announcements) stays | Families can have everything personal removed, and a former leader's quizzes keep working for everyone else | 2026-12-24 |
| 51 | A report never notifies the student leader it is about | Otherwise the person who was reported would know at once that someone reported them | 2026-12-24 |
| 52 | The public schedule and the home page show the meetings from the database, with cancellations, changed times and extra meetings. A place other than the usual one stays with members | Parents plan with that page. A cancelled meeting that is only visible after signing in helps nobody at the school gate | 2026-12-24 |
| 53 | When a writer asks to take a blog post down, it becomes their private draft again. Nothing is ever written in a reviewer's name | "Changes requested" is the wrong answer to "please remove it", and a made-up note puts words in someone's mouth | 2026-12-24 |
| 54 | A sentence about privacy names everyone who can look, also the advisor | "Only you can see this" wasn't true for the advisor's member pages. Students and parents have to be able to rely on it | 2026-12-24 |
| 55 | Independent readers check the user guide: they do exactly what a task says, with nothing but the text | The people who write a guide don't notice what they left out | 2026-12-24 |
| 56 | Four pillars (Speak, Think, Connect, Serve) replace Write, Speak, Engage. Courses keep their three subjects | The owner's revised plan for spring 2027: less creative writing, more debate, civic life, guests and service | 2026-12-28 |
| 57 | The term plan is part of the code (`src/config/term-plan.ts`, `content/meetings`) and flows into meetings nobody has edited. Titles are public, agendas are for members | One plan feeds the schedule, the home page, the calendar feed and the members' area, and the advisor still has the last word on the site | 2026-12-28 |
| 58 | Public pages say "Guest planned" and never who, until a guest has confirmed | None of the partnerships in the plan is agreed yet, and a name on a school club's website is a promise | 2026-12-28 |
| 59 | The room is a server setting (`CLUB_MEETING_ROOM`) that only members see | The repository and the schedule are public, and most members are minors | 2026-12-28 |
| 60 | Courses added by a release start members-only | The advisor decides what visitors read (decision 39) | 2026-12-28 |

---

## 11. Open questions

1. ~~School-calendar excluded meeting dates~~ — answered 2026-12-28: no meeting on February 2, February 16 and April 13
   (`CLUB.schedule.excludedDates`). The advisor can still cancel a single meeting in `/admin/meetings`.
2. School review of privacy notice / parental-consent process; who confirms consent (advisor).
3. Custom domain (e.g. `civicvoices.org`) and whether to move to a paid (non-dev/test) Azure subscription.
   Interim: the free short link `https://civicvoices.azurewebsites.net` (decision 17).
4. Additional student leaders and their roles; guest speaker profiles (only with permission).
5. Whether to enable Azure AI Content Safety (F0, 5k records/month) in addition to the word filter.
