# Civic Voices — Project Plan & Status

> **Quick summary (resume here next time)**
> 1. Read "Current status" and "Next steps" in this file first, then `docs/PRODUCT_DESIGN.md` (design) and
>    `docs/ARCHITECTURE.md` (technical conventions).
> 2. Local development: start Postgres in Docker (`docker start civic-voices-pg`) → `npm run db:sync` →
>    `npm run db:seed` → `npm run dev`.
> 3. Deploy: pushing to `main` runs the checks and deploys to Azure automatically (GitHub Actions + OIDC).
>    - Infrastructure: `infra/main.bicep`.
>    - Secret parameters: only on the owner's PC, `C:\Users\xiangz\.civic-voices\azure-params.json` (never in Git).
> 4. Rules for parallel agents are in `AGENTS.md`: each module edits only its own folder, and the integrator changes
>    shared files.
> 5. After each phase, update the status tables and the session log in this file.
> 6. Work milestone by milestone (section 0; M6 came before M4 and M5). When a milestone is finished and deployed, **stop** and give the
>    owner a test checklist. Start the next one only after the owner confirms.
>    **M4 (farm, kitchen, games) has been on hold since 2026-12-06:** don't start it until the owner asks.
> 7. The integrator is the owner's main Copilot session (confirmed by the owner on 2026-12-05). It starts and restarts
>    local services, builds, generates and rehearses migrations, commits, pushes and verifies deploys itself, without
>    waiting for the owner. Module sub-agents still follow `AGENTS.md`: no servers, no builds, no commits.
> 8. At the start of every session, check member feedback first: run
>    `npm run feedback -- list --status needs-reply`, then answer with `show`/`reply`. AI replies are labeled as AI.
>    The process and reply guidelines are in `AGENTS.md` ("Member feedback loop"); token setup is in section 6
>    ("AI agent API token").
> 9. Guides:
>    - **`/guide` on the website** (`src/modules/guide`): the user guide for visitors and families, students, student leaders and
>      the advisor, with pictures. A browser carries out every task in it (`npm run guide`), and unit tests fail when a button it
>      names is gone. Update it with the screens, see the module's README.
>    - `docs/USER_GUIDE.md`, the quick guide for the owner and advisor: site addresses, Azure, admin sign-in, common
>      tasks.
>    - `docs/ROLE_GUIDE.md`, every role's actions in detail, a reference for the team.
>
>    Update them when features or screens change. The repo is public, so never put passwords in them.
> 10. Everything in this repository is written in English, even when the owner chats in Chinese (owner decision,
>     2026-12-06).

**Owner:** z1man (GitHub) · **Repo:** https://github.com/z1man/civic-voices · **Local:** `D:\Source\Test\civic-voices`
**Last updated:** 2026-12-28

---

## 0. Milestones (work one at a time; stop after each for owner testing)

Each milestone ends with: automated checks green → deployed to Azure → PROJECT_PLAN.md updated →
**stop and hand the owner a test checklist** (URLs, accounts, what to try). The next milestone starts only
after the owner has tested and given feedback.

| # | Milestone | Scope | Status |
| --- | --- | --- | --- |
| **M1** | Foundation + public site + accounts + admin + hub core | Design system & shells; public pages (home, about, schedule, join, FAQ, guidelines, privacy); invite-code sign-up, sign-in, password change; admin console (members, invites with QR cards, moderation queue, reports, settings, audit); hub core (dashboard v1, settings with avatar, profile, notifications, achievements); first Azure deploy | ✅ Deployed 2026-12-04; owner approved proceeding to M2 on 2026-12-05 |
| **M2** | Learning | Courses (6 courses, 30 lessons) with progress; Practice quizzes + daily challenge + quiz builder; Speech Studio (timer, Table Topics, log, rubric feedback); Live Quiz (Kahoot-style) | ✅ Deployed 2026-12-05 (commit `8274aeb`); owner accepted 2026-12-06 |
| **M2.5** | Feedback & AI dev loop | Topbar feedback (bug/idea/content/other + page/device details, on by default and easy to switch off); private threads; advisor inbox (blog-style), internal notes, statuses, hide replies; "You said, we did" updates; AI dev assistant API + `npm run feedback` CLI | ✅ Deployed 2026-12-06 (commit `69a52c7`, CI run 47685716107); production agent token set (revision `0000006`) |
| **M3** | Community & club | Meetings (21 dates, RSVP, code/QR check-in, agenda/minutes, .ics); Forum; Q&A; Blog (public + studio + review); Volunteer hub | ✅ Deployed 2026-12-06 (commit `2b25b56`, CI run 47700739931, revision `0000007`); owner went on to M6 on 2026-12-24 |
| **M6** | Learning platform | The owner asked for "a mature, professional site for online learning, attending class, publishing information, organizing activities and sharing". Classes (teacher-led, live sessions, assignments, grades); events with sign-up and check-in; announcements and public news; resource library; Writing Lab; course notes, certificates and a public catalog; search, calendar, help center, insights; hub, home page and admin overview redesigned around "what's next" | ✅ Deployed 2026-12-24 (commit `72540b9`, CI run 51674384302, revision `0000010`); **waiting for owner acceptance** |
| **M6.1** | User guide | The owner asked for a manual on the website that teaches every role how to use it, and for proof that it is right. `/guide`: 4 chapters, 35 topics, 180 tasks with 685 numbered steps and 117 pictures, search, "who can do what", printable chapters, and a link to the matching part at the bottom of every members' page. Everything that was awkward to explain was fixed in the site instead | ✅ Deployed 2026-12-25 (commit `78b9900`, CI run 51768658614, revision `0000013`); **waiting for owner acceptance** |
| **M6.2** | Spring 2027 plan | The owner's plan for the term, on the site: 18 meetings in five units with titles and agendas, no meeting on 2/2, 2/16 and 4/13, four pillars (Speak, Think, Connect, Serve), four new courses with quizzes, 64 more library items (contests, debate, pitching, negotiation, civics, service, AI), the room for members only | ✅ Deployed 2026-12-28 (commit `12139ed`, CI run 52425558002, revision `0000014`); **waiting for owner acceptance** |
| **M4** | Play | Farm (growing crops), Kitchen (cooking), Arcade (10 games), opt-in leaderboards, club goals | ⏸️ On hold — owner decision 2026-12-06: don't start farm, kitchen or games until the owner asks |
| **M5** | More & polish | Yearbook (class pages and alumni), launch prep (domain, alerts, school review). Writing Lab, hub widgets and the accessibility review moved into M6 | ⏳ |

---

## 1. Current status (update this first)

| Phase | Status | Notes |
| --- | --- | --- |
| Research (design, features, tech) | ✅ Done | Findings captured in PRODUCT_DESIGN.md / ARCHITECTURE.md |
| Scaffold & contracts | ✅ Done | Next 16.4.6, shadcn (radix-vega, all components), deps pinned, registry, stubs, emoji assets, Dockerfile, CI, Bicep |
| Foundation (F1 data/auth/services, F2 design system/shells) | ✅ Done | 56+ tests; smoke e2e; DESIGN.md; ARCHITECTURE cookbook |
| Content (courses; quizzes/prompts/data) | ✅ Done | content A on main (6 courses, 30 lessons); content B on branch `content/m2-data` |
| **M1** modules (site, admin, hub) | ✅ Done | 132 tests green, lint/typecheck/build clean, Docker image verified against a fresh DB |
| M1 security review | ✅ Fixed | failure-only sign-in throttling, NAT-friendly sign-up limits, no self-moderation, DB TLS `verify-full`; network isolation + least-privilege role → backlog P1 |
| M1 deploy | ✅ Live | commit `05eb819`, CI run 47488908108 green (verify + deploy + smoke), revision healthy with probes |
| M2 implementation | ✅ Done | learn, practice, speech, live and private hub widgets; 15 new module tables |
| M2 automated checks | ✅ Passed | full lint, typecheck, 250 unit/DB tests (36 files), production build. `e2e/m2.spec.ts` adds 5 browser journeys: staff publishing, all four answer types, daily/history, moderated speech feedback, host/player live rounds. A 15-page desktop and 390px dark-mode inspection found no overflow |
| M2 release migration | ✅ Rehearsed | `drizzle/0001_m2_learning.sql` only creates the 15 M2 tables with their FKs/indexes; M1 tables are untouched. On a fresh `civic_ci` DB, the bundled container scripts ran migrate + production seed twice (restart-safe): 6 courses, 30 lessons, 10 quizzes, 120 questions. The migrated schema matches the dev schema (`pg_dump`) |
| M2 CI-parity e2e | ✅ Passed | production build (`next start -p 3100`) on that fresh migrated DB with demo accounts: 9/9 Playwright tests (4 smoke + 5 M2) with 2 workers |
| M2 deploy | ✅ Live | commit `8274aeb`, CI run 47597461826 green (verify 3m02s incl. e2e 9/9, deploy 2m40s). Revision `ca-civic-voices--0000004` is Running/Healthy with 100% traffic; its logs show `2 migrations recorded`, 6 courses + 10 quizzes seeded and all module seeds ✓. Existing M1 accounts/invites kept |
| M2 owner acceptance | ✅ Accepted | 2026-12-06: owner tested M2, no issues; approved M3 and asked for a feedback feature first |
| M2.5 feedback | ✅ Built | module `feedback` (4 tables, migration `0002_feedback.sql`), agent API + CLI, privacy notice update. Code review fixed two path issues (usernames in `/u/<name>` paths are redacted; `/.//host` can't become an off-site link). 272 unit/DB tests (39 files), lint/typecheck clean |
| M2.5 release rehearsal | ✅ Passed | fresh `civic_ci`: bundled migrate (3 recorded) + production seed ×2; feedback schema identical to dev; production build on `next start -p 3100`: 16/16 Playwright (4 smoke + 5 M2 + 7 feedback) |
| M2.5 deploy | ✅ Live | commit `69a52c7`, CI run 47685716107 (verify 4m48s incl. e2e 16/16, deploy 4m02s). Revision `0000005` logs: 3 migrations recorded, all module seeds OK (feedback seeds nothing in production). Then `AGENT_API_TOKEN_SHA256` added as secret `agent-api-token-sha256` → revision `0000006` Healthy, 100% traffic. Smoke: health OK; agent API 401 without/with a wrong token; `npm run feedback -- list` (prod) OK; signed-out `/feedback` → login; privacy notice updated |
| M3 implementation | ✅ Done | meetings, forum, Q&A, blog, volunteer (5 parallel module agents from `docs/AGENT_PROMPTS.md`) + hub widgets, DB-backed next-meeting card and greeting, admin overview to-dos (blog reviews/takedowns, volunteer hours), readable audit entries; 13 new tables in `drizzle/0003_m3_community.sql` (no changes to existing tables) |
| M3 code review | ✅ Fixed | nothing high/critical. Publishing a blog post and approving volunteer hours now carry the version the reviewer saw, so a writer's/member's edit in between is refused. The same race on forum/Q&A moderation → backlog P2. E2E found `/qa` 438px wide at 390px (`.sr-only` labels escaping an unpositioned scroller) → fixed there and in the blog topic filter |
| M3 automated checks | ✅ Passed | full lint, typecheck, 437 unit/DB tests (51 files). `e2e/m3.spec.ts` adds 7 browser journeys: special-meeting RSVP + code check-in + private roster/CSV, moderated forum thread (reply, reaction, pin, lock, search), Q&A helpful + accept, blog review → publish → unpublish (signed-out pages and RSS show the display name only), volunteer hours approval, hub widgets, `/qa` phone layout |
| M3 release rehearsal | ✅ Passed | fresh `civic_ci`: bundled migrate (4 recorded) + production seed ×2 (21 meetings, 7 forum categories, 18 volunteer listings; the second run adds nothing); schema identical to dev (`pg_dump`); production build on `next start -p 3100`: 23/23 Playwright (4 smoke + 5 M2 + 7 feedback + 7 M3) with 2 workers |
| M3 deploy | ✅ Live | commit `2b25b56`, CI run 47700739931 (verify 5m28s incl. e2e 23/23, deploy 3m01s). Revision `0000007` Running/Healthy, 100% traffic; logs: 4 migrations recorded, 21 meetings + 7 forum categories + 18 volunteer listings seeded, all module seeds OK. Smoke: `/calendar.ics` 21 events from the DB, `/blog` + RSS + sitemap 200, signed-out M3 routes → `/login`, attendance CSV 401 |
| M6 implementation | ✅ Done | Foundation by the integrator, then 7 module agents in parallel (`docs/AGENT_PROMPTS.md`): announcements, classes (teacher console, student side), events, resources, writing, learn. The integrator built search, calendar, help center, insights, hub, home page, versioned moderation approvals and report snapshots |
| M6 release migration | ✅ Generated | `drizzle/0004_m6_learning_platform.sql`: 26 new tables; new nullable columns on `reports` and `learn_course_completions`; `learn_courses.public_listed` (default false; true for the seeded courses, except those someone other than the advisor has changed since). Nothing is dropped or rewritten |
| M6 accessibility | ✅ Passed | axe: 0 violations on every member, staff, admin and public page, light and dark, desktop and phone |
| M6 independent reviews | ✅ Fixed | One security review (12 findings: 2 medium, the rest low) and three correctness reviews that ran the services against PGlite (about 50 findings), each repeated on the fixes. All fixed, with tests. The important ones: hidden text could come back after two edits (also on the live site), an old tab could overwrite newer class work, a private "Save" could show a student their grade, and leaders could change public courses. The live site was also open to one-post attacks that are closed now: thousands of blank lines, nested quotes, lists, footnotes or asterisks could freeze the server or crash a page (`markdownOptions`) |
| M6 resilience | ✅ Built | A lost connection, an ended session or a page from before a release is now a message in the form instead of the error page, and typed text stays (`tryAction`, `keepForm`, `useActionForm`) |
| M6 automated checks | ✅ Passed | full lint, typecheck, 914 unit/DB tests (90 files). `e2e/m6.spec.ts` adds 10 browser journeys: search, calendar, a class from the first session to the returned grade, an announcement to confirm, an event with one spot and a waitlist, a course certificate, a shared link, a Writing Lab draft with feedback, insights, the public site |
| M6 release rehearsal | ✅ Passed | Fresh `civic_ci` and an upgrade of a database made by the live version (`origin/main`): bundled migrate (5 recorded) + production seed ×2, both schemas identical to dev (`pg_dump`). Production build on `next start -p 3100`: 33/33 Playwright (4 smoke + 5 M2 + 7 feedback + 7 M3 + 10 M6) with 2 workers, a crawl of about 120 pages as every role, and the attack texts above at 30,000 characters |
| M6 deploy | ✅ Live | commit `72540b9`, CI run 51674384302 (verify 9m42s incl. e2e 33/33, deploy 5m03s). Revision `0000009` Healthy, 100% traffic; logs: 5 migrations recorded, 38 library items and 4 collections added, all module seeds OK, existing accounts kept. Smoke: all public pages, six public courses, feeds and sitemap 200; members' and staff pages → `/login`; APIs 401. Then liveness probe `/api/health/live` and 5 s probe timeouts applied to the live app (as in Bicep) → revision `0000010` Healthy |
| M6.1 user guide | ✅ Written | Framework by the integrator, texts, walks and pictures by 5 authors in parallel, each with an own copy of the site and database. One **walk** per task: a browser does the same steps with the same words, checks the result and takes the picture (172 walks in 34 spec files, `e2e/guide`) |
| M6.1 site fixes | ✅ Fixed | What the authors ran into: leaving any page with longer unsaved text asks first; deleting an account keeps the quizzes it made (migration `0005_keep_quizzes.sql`); a report never notifies the leader it is about; the sign-up form reports everything that's missing at once and sends people to the advisor for a code; course and lesson addresses follow the title; Q&A says why a post was flagged; private speeches say "Approved"; tabs on a phone show that there are more; headers of events and classes stay up to date |
| M6.1 first reader check | ✅ Fixed | Five independent readers (a visitor, a learner, a community member, a leader, the advisor) did the tasks with nothing but the text and wrote down every place where they had to guess: about 90 findings, all fixed, most of them in the site. The important ones: the public schedule now shows cancelled, moved and extra meetings; the bell, the menu and the banner stay up to date without a reload; **Check in now** appears by itself; a blog post whose writer asked to take it down becomes their private draft; privacy sentences name everyone who can look; permission is always "in writing"; one page lists every way to earn XP; the overview lists event ideas without an answer; a new page always opens at its top |
| M6.1 code review | ✅ Fixed | One correctness review of all site changes with real components in a browser, repeated on the fixes: 8 + 5 confirmed problems, all fixed with tests. The important ones: a report could show moderators a private blog draft; an automatic refresh without Wi-Fi replaced the page (and the QR code on the big screen) with the browser's error page; text typed while a form was being sent counted as saved; the second new notification didn't show; unsaved minutes stopped the counter on the big screen |
| M6.1 second reader check | ✅ Fixed | Five new readers did all 180 tasks again on fresh copies and checked every claim: nobody got stuck, about 45 sentences or steps weren't exact, and 12 small bugs of the site came up. All fixed. The important ones: a question asked during a live quiz in fullscreen opened behind the screen; special meetings shifted the numbers of the weekly ones; an edited forum reply was wider than a phone; a teacher's open session page didn't offer attendance and the recap by itself; the texts now say that the word filter holds strong swear words, not insults |
| M6.1 claims check | ✅ Fixed | Six fact checkers compared every sentence of the final texts (about 2,700 claims) with the source: 20 weren't exact, no step was wrong. Where the text described how it should be, the site changed: visits really keep people signed in now (the browser's cookie used to end 30 days after signing in, however often someone came); the advisor's view of a profile no longer lists recent XP, from which quiz scores could be read; "Needs your attention" can really be empty; the audit log names the AI assistant. The rest is corrected in the texts |
| M6.1 addresses to type | ✅ Built | Invite cards, codes on the big screen, certificates and the printed guide show the short address `civicvoices.azurewebsites.net`, as in the guide's pictures, instead of the long one (`typedOrigin`, GitHub variable `SHORT_SITE_URL`). Links and QR codes hold the real address |
| M6.1 tablets and big screens | ✅ Fixed | On an upright iPad, the buttons of a page squeezed its title into a column of single letters, and since the fixes for narrow phones a check-in code could break into two lines on the big screen. In windows under 1152 pixels, the menu now opens over the page; page headers wrap; codes always fit. Checked: all routes with real records at ten widths from 320 to 1920 pixels, and the big screens at ten sizes. `captureLayouts` in the end-to-end tests looks for words that are broken in two from now on |
| M6.1 automated checks | ✅ Passed | full lint, typecheck, 1096 unit/DB tests (99 files). All 172 walks of the guide on five fresh copies of the site, 34/34 Playwright on a production build, all 178 routes with real records from 320 to 1920 pixels (nothing wider than the screen, no word broken in two), a crawl of about 120 pages as every role, and axe: 0 violations on the new and changed pages |
| M6.1 release rehearsal | ✅ Passed | Fresh `civic_ci`: bundled migrate (6 recorded) + production seed ×2, nothing changed the second time |
| M6.1 deploy | ✅ Live | In three steps: revision `0000011` (`7895219`, the guide), `0000012` (`dd3721e`, narrow phones) and `0000013` (`78b9900`, claims, tablets, addresses to type; CI run 51768658614: verify 9m56s incl. e2e 34/34, deploy 3m05s). Healthy, 100% traffic; logs: 6 migrations recorded, all module seeds OK, existing accounts kept. Checked live: all 40 pages of the guide with every picture and link, its search and its printable chapters, wrong addresses answer 404; public pages, feeds and sitemap 200, members' and staff pages → `/login`, APIs 401; nothing wider than a phone of 320 pixels; a members' page renews the sign-in cookie, a public page never sends it |
| M6.2 content | ✅ Written | `src/config/term-plan.ts` (public titles) and `content/meetings` (18 agendas of exactly 60 minutes). Courses: Debate and Critical Thinking, Interviewing and Connecting with Professionals, Negotiation and Diplomacy, AI and Society (20 lessons, 60 checks, 4 quizzes with 48 questions). Library: 59 links and 5 pages of our own, 7 new collections. Researched online by agents in parallel; every link was opened, texts are original, and contest dates were compared with the organizers' pages |
| M6.2 review | ✅ Fixed | One code and content review (7 findings, all fixed; all 108 new answer keys right): people who wanted to come on a day off now get one notification, the room is added when a page is read and never stored, a push that only changes lessons or agendas deploys now. The release rehearsal then found that the bundled seed didn't start (it loaded Next.js); CI runs the bundled scripts from now on |
| M6.2 automated checks | ✅ Passed | full lint, typecheck, 1104 unit/DB tests (100 files), 34/34 Playwright on a production build. All 172 walks of the guide: 165 passed in one run on a used database, 4 more on fresh data, and 3 after updating walks that expected the old number of quizzes and courses. Upgrade rehearsed with the bundled seed: 21 old meetings, RSVPs on a day off, and meetings edited by staff |
| M6.2 deploy | ✅ Live | Revision `0000014` Healthy, 100% traffic. Logs: 6 migrations recorded, 4 courses, 4 quizzes and 64 library items added, 18 meetings synced, 3 cancelled, no staff edits in the way. Checked live: public pages 200 without the room, members' pages → `/login`, the new courses aren't in the public catalog, `/calendar.ics` has 18 meetings with titles and 3 cancelled days |

### M1 test checklist (for the owner)

1. Open the site: https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io — browse Home, About,
   Schedule (21 dates, "Add to calendar"), Join, FAQ, Guidelines, Privacy; try phone size and dark mode.
2. Sign in at `/login` as `admin`; password = `seedAdminPassword` in `C:\Users\xiangz\.civic-voices\azure-params.json`.
   Then change it at `/change-password`.
3. `/admin/invites` → create a member invite → copy the sign-up link → print the QR card.
4. In a private window, open the link → sign up as a student (try "under 13" to see the consent banner) → land on
   `/hub?welcome=1` → onboarding → `/hub/settings` (avatar, display name) → `/hub/achievements`.
5. Back as admin: `/admin/users` → confirm parent consent, reset the student's password (temp password → forced
   change), pause/unpause; `/admin/settings` → post an announcement banner and check it in the members area.
6. Report anything that looks off (copy, layout, flow) — feedback goes into M1 fixes before M2 starts.

### Module status board

Status legend: ⏳ not started · 🔄 in progress · ✅ done · 🧪 needs QA · ⚠️ blocked

| Module | Milestone | Status | Key routes | Notes |
| --- | --- | --- | --- | --- |
| foundation-data/auth (F1) | M1 | ✅ | `/login`, `/signup`, `/change-password`, `/api/auth`, `/api/health` | DB, Better Auth, services, tests, seed/migrate |
| foundation-design (F2) | M1 | ✅ | shells, `/styleguide`, `/shell-preview` (dev only) | tokens, layouts, shared components, GameShell, docs/DESIGN.md |
| site | M1 | ✅ | `/`, `/about`, `/schedule`, `/join`, `/faq`, `/guidelines`, `/privacy`, OG, sitemap, robots | the interim `/blog` and config-based `/calendar.ics` were replaced by the blog and meetings modules in M3 |
| admin | M1 | ✅ | `/admin`, users, invites (+printable QR cards), moderation, reports, settings, audit | leaders can't see reporter identity |
| hub | M1, M6 | ✅ | `/hub`, achievements, notifications, settings, `/hub/help`, `/u/[username]` | daily visit reward; happening now, your week, `HUB_WIDGETS` per module; help center by role |
| content-courses | M2, M6.2 | ✅ | `content/courses/**` | 10 courses × 5 lessons, sources for factual claims |
| content-practice-data | M2–M6 | ✅ | `content/{quizzes,speech,writing,resources,volunteer}` | quizzes/speech copied from `content/m2-data` (543dbe9) into `main` with M2, volunteer with M3, writing prompts with M6 (no merge commits); arcade data stays on that branch until M4 |
| learn | M2 | ✅ | `/learn/**`, `/admin/courses/**` | 10 seeded courses (6 public), 50 lessons, 150 checks; private progress; staff course/lesson studio; hub "continue learning" widget. M6: private notes, certificates with a public check (no name), My learning, public catalog (`/courses`) controlled by the advisor |
| practice | M2 | ✅ | `/practice/**`, `/admin/quizzes/**` | 14 seeded quizzes, 168 questions; four question types; frozen attempts; daily challenge; private history; quiz builder |
| speech | M2 | ✅ | `/speech/**` | timing lights, 150 Table Topics, private logs, invitation-scoped moderated rubric feedback, hub summary |
| live | M2 | ✅ | `/live/**`, `/api/live/**` | DB-backed rooms, 6-digit PIN, host controls, polling, server-timed scoring, role-specific payloads, opt-in podium |
| feedback | M2.5 | ✅ | `/feedback/**`, `/admin/feedback/**`, `/api/agent/**` | private threads, AI dev assistant API (token hash, pseudonymous authors, redacted paths), updates feed; see `src/modules/feedback/README.md` |
| meetings | M3 | ✅ | `/meetings/**`, `/admin/meetings/**`, `/calendar.ics` | 18 seeded dates with titles and agendas from the term plan (staff edits kept), RSVP with anonymous counts, 6-character code + QR projector check-in, staff roster/CSV, agenda/minutes, cancel/restore, reminders, hub next-meeting card + greeting; see `src/modules/meetings/README.md` |
| forum | M3 | ✅ | `/forum/**` | 6 categories (the old staff-only Announcements board retired in M6), moderated threads/replies, 4 reactions, pin/lock/hide, literal search, hub "recent discussions" |
| qa | M3 | ✅ | `/qa/**` | moderated questions/answers, helpful marks, accepted answers, "Ask the advisor", hub "questions you could help with" |
| blog | M3 | ✅ | `/blog/**`, `/blog/feed.xml`, `/studio/blog/**`, `/admin/blog/**` | editorial review (leaders never review their own), display name only, no comments, takedown requests, RSS + sitemap |
| volunteer | M3 | ✅ | `/volunteer/**`, `/admin/volunteer/**` | 18 verified Bellevue/Eastside listings from `content/volunteer`, private hour logs, advisor approval (XP × hours, 5/20-hour badges), printable service record |
| announcements | M6 | ✅ | `/announcements/**`, `/news/**` + RSS, `/admin/announcements/**` | audiences, schedule and expiry, pin, "I've read this", site banner; public news by the advisor only; notifications for scheduled posts go out on the next page view |
| classes | M6 | ✅ | `/classes/**`, `/admin/classes/**` | code/QR or open enrollment, weekly series, live sessions with an online room, attendance, materials, assignments with autosave, private grading then return, revisions, gradebook + CSV, archive |
| events | M6 | ✅ | `/hub/events/**`, `/events/**`, `/admin/events/**` | capacity + waitlist, helper roles, reminder, code/QR check-in, recap, ideas with votes; public pages by the advisor only |
| resources | M6 | ✅ | `/resources/**`, `/admin/resources/**` | 102 starter items, 11 collections, staff picks, member shares (always approved first), link checks |
| writing | M6 | ✅ | `/writing/**` | prompts, private drafts with autosave and versions, moderated feedback on a frozen version, copy to Blog Studio |
| guide | M6.1 | ✅ | `/guide/**` | user guide for every role; texts in `src/modules/guide/content`, walks in `e2e/guide`, `npm run guide` |
| search, calendar, insights | M6 | ✅ | Ctrl+K, `/search`, `/hub/calendar`, `/admin/insights` | per-module sources that apply their own visibility; club trends without names, audited member CSV |
| farm | M4 | ⏳ | `/farm/**` | owns `src/modules/farm/items.ts` |
| kitchen | M4 | ⏳ | `/kitchen/**` | owns `src/modules/kitchen/items.ts` |
| arcade (puzzle) | M4 | ⏳ | `/arcade`, `/arcade/[game]` | 2048, minesweeper, sudoku, memory, civicle |
| arcade (action) | M4 | ⏳ | game components only | snake, blocks, breakout, typing, gomoku |
| yearbook | M5 | ⏳ | `/yearbook/**` | moderated signatures |

### Azure environment

| Resource | Name | Region | Status |
| --- | --- | --- | --- |
| Subscription | `efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e` (Visual Studio Enterprise, tenant `54f23789-…`, account neozhumail@gmail.com) | — | active |
| Resource group | `rg-civic-voices` | westus3 | ✅ |
| Container Registry | `acrcivicpvf5jkqtocrkk` (Basic) | westus3 | ✅ |
| Log Analytics | `log-civic-voices` | westus3 | ✅ |
| Container Apps env | `cae-civic-voices-centralus` | centralus | ✅ |
| Container App | `ca-civic-voices` — **https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io** | centralus | ✅ (pulls from ACR via user-assigned identity `id-civic-voices-acrpull`) |
| PostgreSQL Flexible | `psql-civic-voices-centralus-pvf5jkqtocrkk` (B1ms, PG 17, db `civic_voices`, TLS `verify-full`) | centralus | ✅ |
| GitHub OIDC app | `github-civic-voices-deploy` (clientId `69f0ff37-dbad-4222-9e2c-4aaaf8b54cd2`) | — | ✅ Contributor on RG + AcrPush on ACR |
| App Service plan | `asp-civic-voices-shorturl` (Linux, **F1 Free**) | westus3 | ✅ (Central US has no F1 quota) |
| Web App (short link) | `civicvoices` — **https://civicvoices.azurewebsites.net** → 302 to the Container App, keeping path + query (source `infra/short-link/`) | westus3 | ✅ Node 24, HTTPS only; about 10 s cold start after idle |

GitHub repo variables ✅: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`,
`AZURE_CONTAINER_APP`, `AZURE_ACR_NAME`, `SITE_URL`, `SHORT_SITE_URL` (the address people type; links and QR codes use `SITE_URL`).

Region note: PostgreSQL B1ms is `SkuNotAvailable` for this subscription in westus2/westus3/westus, so the app,
its environment and the database run in **Central US** (`appLocation=centralus`); ACR + logs stay in westus3.

Estimated cost: PostgreSQL B1ms ≈ $16/mo · ACR Basic ≈ $5/mo · Container Apps (0.5 vCPU/1 GiB, min 1 replica)
≈ $5–20/mo · logs small · short link (F1) free. ⚠️ Visual Studio subscription credits are licensed for dev/test, not production —
move to a paid subscription for long-term production use.

---

## 2. Next steps

1. **Owner acceptance of M6, the user guide and M6.2 (current step)**: test with the checklist below and send feedback (the Feedback
   button works too).
   **M4 (farm, kitchen, arcade) stays on hold** until the owner asks. Ask the owner what comes next.
2. Every session (integrator): check member feedback first — AGENTS.md → "Member feedback loop".
3. Before inviting students widely: the school's review of the privacy notice, consent and moderation plan (backlog P1).

### M6.2 test checklist (for the owner)

1. **Signed out**: the home page shows the four pillars and "What we do this term"; `/schedule` lists 18 meetings in five units and
   three days off. The room and the names of guests are nowhere.
2. **As a member**: open a few meetings and read the agendas; the room is under **Details**. Follow the links in the agendas.
3. **As Ms. Liu**: read lesson 3 of **AI and Society** (deepfakes, when to tell an adult) and the contact rules in lesson 5 of
   **Interviewing and Connecting with Professionals**. In `/admin/courses`, decide whether the four new courses go on the public
   website. Change an agenda or a title in `/admin/meetings` whenever the plan changes; the site keeps it.
4. **Before January 5**: the first contest deadline is January 20 (**Contests to enter** in the library). When a guest confirms, put the
   name in the title of that meeting.
5. **Not on the website on purpose**: the budget, targets for the number of members, the email to partners, and Amazon, Microsoft or UW
   as partners. None of them has agreed yet.

### M6 test checklist (for the owner)

**The user guide is the easiest way to test:** open `<site>/guide`, choose a chapter, and do what it says. If a step doesn't match the
screen, or a sentence isn't clear, send it with the Feedback button. Send `<site>/guide/visitors` to parents and
`<site>/guide/advisor` to Ms. Liu.

Site: https://civicvoices.azurewebsites.net (short link) or the Container App URL above. Production has no demo accounts: as
`admin`, create one **leader** and two **member** invites in `/admin/invites`, sign up in private windows, and delete the test
accounts in `/admin/users` afterward.

1. **Public site** (signed out): the home page with "Start learning today"; `/courses` → open a course and read its first lesson;
   `/events`, `/news`; phone menu and dark mode.
2. **Hub and search**: sign in as a member. `/hub` shows what's next; press Ctrl+K and search "speaking"; open **Calendar** and
   **Help** (avatar menu).
3. **Class**: as the leader, `/admin/classes` → **New class** → **Create draft class** → **Sessions** → **Add sessions** (today, starting
   in a few minutes, with any https link as the online room) → **Publish class**. As a member, join with the code at `/classes`, use
   **Join class**, then write and **Turn in** an assignment the leader published. The leader marks attendance and grades it: after
   **Save** the member sees nothing; after **Return to student** they see the score and feedback. The other member can't open the class.
4. **Announcement**: as the leader, post one to **Members** with **Ask readers to confirm**; a member confirms; the leader sees who
   hasn't. As `admin`, post a **Public** one and check `/news`, then take both down.
5. **Event**: as `admin`, plan a public event for today with 1 spot. Member A signs up, member B joins the waitlist, A cancels and B
   gets the spot. Open check-in, B enters the code. The public page never shows a name.
6. **Library**: a member shares a link; it waits for approval; approve it in `/admin/moderation`; the other member finds and saves it.
7. **Writing Lab**: a member writes a draft (reload: it's still there), chooses **Ask for feedback**; approve it; the other member
   gives a glow, a grow and a question.
8. **Certificate**: finish a course as a member → **Certificate** → print it, then check its code at `/certificates` signed out: it
   confirms the course without a name.
9. **Insights**: `/admin/insights` and **Member report (CSV)** as `admin`; a leader can't open it.
10. **Who decides what is public**: as the leader, open a course in `/admin/courses`: a note says only Ms. Liu can change it, and
    the form is switched off. As `admin`, the switch **Show on the public website** is on the same page.
11. **Bad Wi-Fi**: as a member, write a forum post, turn Wi-Fi off and press **Post discussion**: a message appears and the text is
    still there. Turn it on again and post.

`e2e/m6.spec.ts` (run by CI on every push) automates 2–9 against a fresh database.

### M3 test checklist (for the owner)

Site: https://civicvoices.azurewebsites.net (short link) or the Container App URL above. Production has no demo
accounts: as `admin`, create one **leader** and two **member** invites in `/admin/invites` (sign one member up as
"under 13" to see the parent-consent gate), sign up in private windows, and delete the test accounts in `/admin/users`
afterward.

1. **Meetings**: `/meetings` lists the term's 21 dates. As a member, RSVP to the next meeting; the hub card shows the
   same. As admin, open that meeting in `/admin/meetings` and try **Cancel meeting…** (the member gets a notification)
   and **Restore meeting**. Then **Add a special meeting** for today (or use today's meeting) → **Open check-in** →
   **Projector view**: the member scans the QR with a phone or types the 6-character code at `/meetings/check-in`, and
   the roster shows them present (a meeting with attendance can't be cancelled). Download **Attendance CSV**, then
   **Delete special meeting**. Subscribe to `/calendar.ics` in a calendar app.
2. **Forum**: a member starts a discussion in `/forum` (with pre-moderation on, approve it in `/admin/moderation`);
   the other member replies and reacts; as leader, **Pin to top** and **Lock replies**; report a post and find it in
   `/admin/reports`; try search.
3. **Q&A**: member A asks at `/qa/ask` (try "Ask the advisor"); member B answers (the hub suggests questions to help
   with); A marks it **Helpful** and **Accept answer**.
4. **Blog**: a member writes in Blog Studio (`/studio/blog`) and submits; as leader in `/admin/blog`, **Request
   changes**; the member resubmits; as admin, **Publish** → the public `/blog` and RSS `/blog/feed.xml` show the display
   name only. The member then uses **Ask to take it down** → the admin overview lists it → **Unpublish**, and the member
   deletes the post.
5. **Volunteer**: browse `/volunteer` (category and age filters), open a listing → **Log hours here**; as admin,
   approve it in `/admin/volunteer` (the toast shows the XP; 5 and 20 hours earn badges); the member prints
   `/volunteer/summary`. Optionally **Add opportunity** or archive one in `/admin/volunteer/opportunities`.
6. **Admin overview** (`/admin`): "Needs your attention" lists blog posts to review, takedown requests and volunteer
   hours to approve; "Recent activity" describes module actions in plain words (e.g. "Approved volunteer hours").
7. Check phone size and dark mode. Report anything that looks off with the **Feedback** button — the integrator
   session reads it at the start of each session.

`e2e/m3.spec.ts` (run by CI on every push) automates flows 1–5 against a fresh database.

### M2.5 feedback checklist (optional, for the owner)

1. As a member (or a test member account), press **Feedback** in the top bar on any page, send a bug and an idea.
   Check `/feedback` (your list) and the conversation page.
2. As `admin`, open `/admin/feedback`: reply, add an internal note, change the status (try "Planned" with a note), and
   hide a reply. The member sees replies and statuses, never internal notes or hidden replies, and gets notifications.
3. Ask the integrator session to "check feedback": the AI dev assistant lists it with the CLI and replies (labeled AI).
4. In `/admin/feedback/updates`, publish a "You said, we did" post linked to the feedback; the member sees "Including
   yours" on `/feedback/updates`. Delete test items afterwards (Delete on the feedback page).

### M2 test checklist (for the owner)

Site: https://civicvoices.azurewebsites.net (short link) or the Container App URL above. Production has no demo
accounts. Sign in as `admin`, create one **leader** and two **member** invites in `/admin/invites`, and sign up in
private windows. Delete those test accounts in `/admin/users` afterward. The seeded content (6 courses, 10 quizzes) is
already published, so builder tests can stay as unpublished drafts.

1. **Courses**: as a member, open a course in `/learn`, answer a lesson's three checks, then revisit it. Saved
   feedback stays and the hub shows "continue learning". As admin, create a draft course and lesson in
   `/admin/courses`, preview them, and optionally publish then move them back to draft.
2. **Practice**: as a member, take a `/practice` quiz, reload midway (it resumes), finish, and find it in
   `/practice/history`. Complete `/practice/daily`. Another member can't open your attempt link. As admin, build a
   quiz with all four question types in `/admin/quizzes/new` and keep it unpublished.
3. **Speech Studio**: draw prompts in `/speech/topics`; try `/speech/timer` (green/yellow/red, fullscreen). Member A
   logs a speech in `/speech/log`, admin approves it in `/admin/moderation`, A invites member B, B leaves feedback,
   admin approves it, A reads it, then A revokes the invitation.
4. **Live Quiz**: admin or leader opens `/live/host` and picks a quiz. Members join at `/live` with the PIN (phones
   are fine), answer, reveal and finish. Also try a timer running out, closing the room early, refreshing a player's
   tab mid-question, turning Wi-Fi off/on, and projector view.
5. Check phone size and dark mode, and report anything that looks off (copy, layout, flow).

`e2e/m2.spec.ts` (run by CI on every push) automates flows 1–4 against a fresh database. It refuses to run unless
`DATABASE_URL` is a local `civic_dev`/`civic_ci` database, turns traces off because it types passwords, and saves
desktop/mobile-dark screenshots to `test-results/`. It leaves its staff fixtures unpublished, closes unfinished rooms
and deletes its test speech log.

---

## 3. Backlog (beyond waves)

| Priority | Item |
| --- | --- |
| P1 | **DB network isolation** (security review M1): VNet-integrated Container Apps env + private endpoint for PostgreSQL, remove the `AllowAzureServices` 0.0.0.0 rule (today: strong password + verified TLS only) |
| P1 | **Least-privilege DB role** for the app (today the app uses the server admin login); keep admin for migrations only |
| P1 | Custom domain + managed certificate on Container Apps (interim: free short link https://civicvoices.azurewebsites.net, `infra/short-link/`). Then set the GitHub variable `SITE_URL` to it and delete `SHORT_SITE_URL` |
| P1 | School review: privacy notice, consent workflow, moderation plan |
| P1 | Azure Monitor alert on health-check failures; budget alert on the subscription |
| P1 | Database backups policy review (7-day PITR now); export script for advisor |
| P2 | Azure AI Content Safety (F0) as a second moderation signal |
| P2 | Word filter: hold insults aimed at a person ("you're stupid"), not only strong swear words. With pre-moderation on (the default), somebody reads every member's post first anyway |
| P3 | Classes: let a student throw away a started revision. Today they put the old text back and turn it in again |
| P2 | Microsoft/Google sign-in for adults (advisor, guests) |
| P2 | Offline support for the speech timer and games (the site can already be added to a phone's home screen) |
| P2 | Tell students when a class's usual place or online room changes in its settings (today only a single session's change notifies them) |
| P2 | Run the browser journeys in Firefox and WebKit too (today Chrome/Edge only) |
| P2 | Spanish/Chinese UI (i18n) for families |
| P3 | `npm audit --omit=dev` flags `cross-spawn` (critical, Windows-only command injection) via the `shadcn` CLI package; not used at runtime in the Linux image — update with the next dependency refresh |

---

## 4. Risks & mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Minors' privacy / COPPA | High | Data minimization, consent gating, moderation, no DMs; school review before launch |
| VS subscription is dev/test-only | Medium | Fine for pilot; move to paid subscription for production |
| PostgreSQL SKU/region restrictions | Medium | Use Central US (verified); keep `appLocation` param in Bicep |
| Parallel agents conflicting | Medium | Module ownership, pre-created registries/stubs, locks for typecheck/db, integrator-only shared edits |
| Limited local RAM (~5 GB free) | Medium | ≤7 concurrent agents, one shared dev server, serialized typecheck |
| npm proxy prerelease `latest` tags | Medium | Always pin versions; check `npm ls` for `-rc/-beta`; normalize lockfile URLs before commit |
| Pushing workflow files needs `workflow` scope | Low | Push with Git Credential Manager (has scope) using the Start-Process pattern |
| Content inaccuracy | Medium | Sources required for factual items; advisor review of courses/quizzes |

---

## 5. Agent playbook (how work is parallelized)

- **Integrator = the owner's main Copilot CLI session.** On 2026-12-05 the owner asked not to wait for them to start
  anything. The integrator keeps the local stack running (Docker Postgres; reuse the dev server on :3000 or start
  `npm run dev` when it is down), runs `db:sync`/`db:seed`, builds, generates and rehearses migrations, commits,
  pushes and verifies deploys. Module sub-agents still follow AGENTS.md: no server start, builds, commits or pushes.
- Rules for every coding agent: [`AGENTS.md`](../AGENTS.md). Contracts: [`ARCHITECTURE.md`](./ARCHITECTURE.md).
  Visual system: [`DESIGN.md`](./DESIGN.md).
- One agent per module; it may only edit `src/modules/<id>/**`, its route folders, its tests/content.
  Shared files (`package.json`, `globals.css`, root layout, `src/lib/**`, `src/db/**`, registries) are edited by
  the integrator only.
- Pre-created per module: `schema.ts`, `seed.ts`, `moderation.ts` (UGC), placeholder pages; cross-module
  contracts are stubbed first (e.g. `src/modules/blog/queries.ts → listPublishedPosts`).
- Verification per agent: `npx vitest run src/modules/<id>`, `npm run typecheck` (locked), eslint on own paths,
  `npm run db:sync` + `npm run db:seed` (locked), screenshots against the shared dev server at :3000.
- Prompt template for a module agent:
  1. Context (club, stack, safety), path, who else is working in parallel.
  2. Read list: AGENTS.md, ARCHITECTURE.md (+ cookbook), DESIGN.md, registry, relevant contracts, Next docs.
  3. Owned files/routes, tables, actions, seeds, required exports for other modules.
  4. UX spec with references and acceptance criteria.
  5. Verification + final report format.

---

## 6. Runbook

### Local development

```powershell
# prerequisites: Node 24+, Docker Desktop, Azure CLI, GitHub CLI
docker start civic-voices-pg          # first time: see "Create the dev database" below
npm run db:sync                        # push schema to the dev DB (drizzle-kit push)
npm run db:seed                        # admin, demo users (dev), content
npm run dev                            # http://localhost:3000
```

Create the dev database (first time):

```powershell
docker run -d --name civic-voices-pg --restart unless-stopped -e POSTGRES_USER=civic `
  -e POSTGRES_PASSWORD=<random> -e POSTGRES_DB=civic_dev -p 54329:5432 `
  -v civic-voices-pgdata:/var/lib/postgresql/data postgres:17-alpine
```

`.env.local` keys (never commit): `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`,
`SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`, `SEED_DEMO_USERS`, `SEED_DEMO_PASSWORD`.

### Quality gates

```powershell
npm run lint; npm run typecheck; npm test; npm run build; npm run e2e
```

### Database changes

```powershell
npm run db:generate                    # create a migration in drizzle/ after schema changes (commit it)
npm run db:migrate                     # apply migrations (production applies them at container start)
```

### Release rehearsal (milestones with schema changes)

The container runs the bundled `migrate.mjs` + `seed.mjs` at every start, so a broken migration or seed blocks the
new revision. Before pushing, rehearse on a throwaway `civic_ci` database on the same local server. Use that name:
`e2e/m2.spec.ts` only accepts `civic_dev`/`civic_ci`. The dev server keeps :3000.

```powershell
docker exec civic-voices-pg psql -U civic -d civic_dev -c "CREATE DATABASE civic_ci"
$env:DATABASE_URL = "<DATABASE_URL from .env.local, with /civic_dev replaced by /civic_ci>"   # never print it
node scripts/build-scripts.mjs                                   # → dist-scripts/ (what the image runs)
$env:NODE_ENV = "production"
node dist-scripts/migrate.mjs; node dist-scripts/seed.mjs; node dist-scripts/seed.mjs   # 2nd seed = restart
Remove-Item Env:NODE_ENV
npm run db:seed                                                  # CI-style demo accounts
# The address of production is long. A page that shows it can be too wide on a phone, which a short one hides.
$env:NEXT_PUBLIC_SITE_URL = "https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io"
$env:NEXT_PUBLIC_SHORT_SITE_URL = "https://civicvoices.azurewebsites.net"
npm run build
# second terminal, same DATABASE_URL:  $env:BETTER_AUTH_URL = "http://localhost:3100"; npx next start -p 3100
$env:E2E_BASE_URL = "http://localhost:3100"; $env:PLAYWRIGHT_CHANNEL = "msedge"; npx playwright test
docker exec civic-voices-pg psql -U civic -d civic_dev -c "DROP DATABASE civic_ci WITH (FORCE)"
Remove-Item -Recurse dist-scripts
```

Also compare `pg_dump -s` of the module tables in `civic_dev` and `civic_ci`; they should match.

### Deploy

- Normal: push/merge to `main` → GitHub Actions `CI / Deploy` → image in ACR → new Container Apps revision.
  Docs-only pushes (`docs/**`, `*.md` outside `content/`) skip CI/deploy. Lessons, library pages and agendas deploy.
- The room of the weekly meetings is the GitHub secret `CLUB_MEETING_ROOM` (`gh secret set CLUB_MEETING_ROOM`, then run the
  workflow again). Only people who are signed in see it. After a Bicep deploy without `meetingRoom`, run the workflow again, too.
- After a deploy, confirm that the **new** revision is the active, healthy one. Its logs should show the migration
  count and `[seed] Modules: ✓ …`. The CI health smoke test alone can still be answered by the previous revision:
  ```powershell
  $sub = "efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e"
  az containerapp revision list --subscription $sub -g rg-civic-voices -n ca-civic-voices -o table `
    --query "[].{name:name, active:properties.active, health:properties.healthState, traffic:properties.trafficWeight, created:properties.createdTime}"
  az containerapp logs show --subscription $sub -g rg-civic-voices -n ca-civic-voices --revision <new revision> --type console --tail 200
  ```
- Infra changes (⚠️ always pass the **currently running image**, or Bicep resets the app to the placeholder):
  ```powershell
  $sub = "efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e"
  $img = az containerapp show --subscription $sub -g rg-civic-voices -n ca-civic-voices --query "properties.template.containers[0].image" -o tsv
  az deployment group create --subscription $sub -g rg-civic-voices -f infra/main.bicep `
    -p "@C:\Users\xiangz\.civic-voices\azure-params.json" -p appLocation=centralus `
    -p image=$img targetPort=3000 enableProbes=true
  ```
- Never change the user's default `az` subscription; always pass `--subscription`.
- `git push` from the Copilot CLI: use the `Start-Process` pattern (see the git-push skill) to avoid GCM capture issues.
- Short link (`civicvoices.azurewebsites.net`): source, settings and update steps in `infra/short-link/README.md`.

### Operations

- Logs: Azure Portal → `ca-civic-voices` → Log stream, or Log Analytics `log-civic-voices`. From the Copilot CLI,
  `az containerapp logs show` crashes on the ✓ in seed logs (Windows console encoding); query Log Analytics with
  `az rest --method post --url https://api.loganalytics.io/v1/workspaces/<customerId>/query --resource https://api.loganalytics.io --body @q.json`
  (ASCII JSON body; wrap text in `replace_regex(Log_s, @'[^ -~]', '?')`; `first`/`last` are reserved KQL names).
- Health: `GET /api/health`.
- Reset a member's password: `/admin/users` → Reset password (temporary password, must change on next sign-in).

### AI agent API token (member feedback)

The AI dev assistant reads and answers feedback through `/api/agent/**` (`npm run feedback`, AGENTS.md → "Member
feedback loop"). The server only stores the token's SHA-256.

```powershell
npm run feedback -- new-token        # prints token + sha256
# 1) put the token in %USERPROFILE%\.civic-voices\agent-api.json:
#    { "prod": { "url": "https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io", "token": "<token>" } }
# 2) put the sha256 in azure-params.json as "agentApiTokenSha256" (keeps Bicep in sync), then set it on the app
#    without a full Bicep deploy (its what-if also touches PostgreSQL/ACR/environment):
$sub = "efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e"
az containerapp secret set --subscription $sub -g rg-civic-voices -n ca-civic-voices --secrets "agent-api-token-sha256=<sha256>"
az containerapp update --subscription $sub -g rg-civic-voices -n ca-civic-voices `
  --set-env-vars "AGENT_API_TOKEN_SHA256=secretref:agent-api-token-sha256"   # first time only; creates a new revision
# rotation: after `secret set`, restart the active revision (az containerapp revision restart) so it reads the new value
npm run feedback -- list --status all    # smoke test (401 = wrong token, 404 = hash not configured)
```

Rotate by repeating both steps; the old token stops working once the revision restarts with the new secret. Use the
Container App URL, not the short link (its 302 turns POSTs into GETs). Local dev: `.env.local` holds `AGENT_API_TOKEN` +
`AGENT_API_TOKEN_SHA256`, and `npm run feedback -- --env local …` reads the token from there.

---

## 7. Session log

| Date | Summary |
| --- | --- |
| 2026-12-04 | Requirements gathered (club site → full platform with learning, community, club ops, games). Research (design/features/tech). Scaffolded Next 16 app, design tokens decided, contracts/registry/stubs, Fluent emoji assets (280), Dockerfile, CI/CD workflow, Bicep. Azure: RG, ACR, Log Analytics, OIDC app + Contributor; PostgreSQL blocked in westus2/3/westus → moved app+DB to Central US. Launched foundation agents F1/F2 and content agents A/B. Created this plan and PRODUCT_DESIGN.md. |
| 2026-12-04 (later) | Owner asked for milestone-by-milestone delivery (stop after each for testing). **M1 shipped**: foundation (F1/F2), site, admin, hub agents; security review (4 medium → fixed/backlogged); container AcrPull via user-assigned identity; DB TLS verify-full; first migration; lint/typecheck/148 tests/build/e2e green locally and in CI; deployed via GitHub Actions OIDC to Container Apps (Central US). Content A (6 courses) committed; content B still running (its files intentionally not committed yet). **Next: owner tests M1 → then M2 (learn, practice, speech, live).** |
| 2026-12-05 | Owner confirmed M1 was usable and requested M2. Implemented learn/practice/speech/live plus private hub integration in the working tree; restored only the M2 quiz/speech data from the content branch. Added 15 module tables and synchronized/seeded local `civic_dev` after a no-removal preflight. Integrated regression run: 158 passed; final practice run including the editor-answer regression: 20 passed; types/lint clean and real PostgreSQL query smoke passed. No production changes, build, release migration, commit or push. Browser QA/screenshots remain blocked by the absent shared dev server; M2 is not yet shipped. |
| 2026-12-05 (browser QA) | Confirmed the existing development server was already running and reused it. Completed the 15-page desktop/mobile inspection and added `e2e/m2.spec.ts`: all 5 core journeys passed, including real staff publication, fresh lesson completion, four-type quiz grading and partial resume, daily/history, non-repeating topics, timing controls, moderated peer feedback/revocation and host/player live rounds. Added 10 result screenshots at 1280px and 390px dark mode; no overflow; keyboard radio selection verified. Typecheck, scoped ESLint and diff whitespace checks passed. Tests account for Next.js streamed not-found responses by checking the denial UI and absence of private response content, not HTTP status alone. No production migration, build, commit, push or deployment. Remaining release and manual live-room resilience checks are listed above. |
| 2026-12-05 (M2 release) | Integrator release prep. Generated `drizzle/0001_m2_learning.sql` (15 new tables only) and rehearsed the container start on a fresh `civic_ci` DB: bundled migrate + production seed ×2 produced 6 courses/30 lessons/10 quizzes/120 questions, with schema identical to dev. Full lint, typecheck, 250 unit/DB tests and production build passed. CI-parity e2e on `next start` + fresh DB passed 9/9. Moved the free short-link source into `infra/short-link/` (3 `node:test` tests) and documented it. Recorded the integrator role (main session runs servers, builds, migrations, commits, pushes). Pushed M2 to `main` for CI deploy. |
| 2026-12-05 (M2 deployed) | Pushed `0186f85` (short link source) and `8274aeb` (M2). CI run 47597461826 passed: verify in 3m02s with e2e 9/9, deploy in 2m40s. Verified revision `ca-civic-voices--0000004` is Running/Healthy with 100% traffic. Its logs show migration 0001 applied (2 recorded), 6 courses + 10 quizzes seeded and all module seeds ✓. `/api/health` reports the DB up; M2 routes redirect signed-out visitors to `/login`; the short link redirects. **Next: owner acceptance testing of M2; do not start M3 before sign-off.** |
| 2026-12-06 | Status review: production healthy (revision 0000004, no app errors since deploy; 4 isolated 1 s probe timeouts → backlog P1). Owner accepted M2, approved M3, and asked for a feedback feature first (private + curated updates, AI replies publish labeled, ship before M3). Built module `feedback` (M2.5): topbar dialog, member list/thread/updates, blog-style admin inbox + detail + updates editor, agent API with hashed token and pseudonymous authors, `npm run feedback` CLI, admin overview attention item, privacy notice, AGENTS.md feedback loop, Bicep param + `APP_VERSION` build arg + CI e2e token. Migration `0002_feedback.sql` (4 new tables only). 269 unit/DB tests, lint, typecheck green; `e2e/feedback.spec.ts` 7/7 locally. |
| 2026-12-06 (M2.5 deployed) | A code-review agent found two path issues, both fixed with tests: `/u/<username>` paths are redacted before storage and in agent JSON, and dot-segment tricks (`/.//host`) can no longer produce an off-site link. Rehearsal on a fresh `civic_ci` passed (migrate 3 recorded, seed ×2, 16/16 e2e on `next start`). Pushed `69a52c7`; CI run 47685716107 green (e2e 16/16). Revision `0000005` applied migration 0002; then set the agent token hash with `az containerapp secret set` + `update --set-env-vars` (a full Bicep what-if also touched PostgreSQL/ACR, so it was skipped) → revision `0000006` Healthy at 100%. Production smoke passed, including `npm run feedback -- list`. Production token lives in `%USERPROFILE%\.civic-voices\agent-api.json`; its hash is in `azure-params.json`. **Next: M3.** |
| 2026-12-06 (M3 deployed) | Imported the volunteer content from `content/m2-data`, expanded the M3 briefs and ran 5 module agents (meetings, forum, qa, blog, volunteer) in parallel. Integrated hub widgets, `BUILT_MODULES`, the XP guide, a DB-backed hub greeting (cancelled days and special meetings read right), admin overview to-dos and readable audit entries; generated `0003_m3_community.sql` (13 new tables). Code review: nothing high/critical; fixed two medium races (blog publish and volunteer approval now check the version the reviewer saw); the forum/Q&A variant went to backlog P2. `e2e/m3.spec.ts` (7 journeys) found a `/qa` overflow at 390px (fixed there and in the blog topic filter); two of its own optimistic-UI waits were tightened after the production-build run. Rehearsal on a fresh `civic_ci`: migrate 4 recorded, seed ×2 idempotent, schema identical to dev, 23/23 e2e on `next start`. Pushed `c6a3f4d` + `2b25b56`; CI run 47700739931 green; revision `0000007` healthy; production smoke passed; no member feedback waiting. **Next: owner acceptance of M3 (checklist in §2), then M4.** |
| 2026-12-06 (later) | Owner asked to push to GitHub (already in sync at `3f1dc25`) and put M4 (farm, kitchen, games) on hold. Recorded in §0/§2 and PRODUCT_DESIGN decision 26. **Next: owner acceptance of M3; ask the owner before starting anything new.** |
| 2026-12-06 (guides) | Owner asked for a guide and then for an English-only repo. All Chinese text is now English (`ed52175`), and AGENTS.md rule 9 keeps everything in the repo English. Added `docs/ROLE_GUIDE.md`: 4 parallel agents drafted the parts from the code (225 step-by-step tasks), and the integrator wrote the role overview, guests/consent, rewards and safety appendices and checked labels against the code. Fixes found along the way: the Settings page now names the switch "Show me on club leaderboards" (as members see it), and the guide uses the real invite label "Student member" and the Grade 6–12 range. Backlog P3: approval notice copy for private speech logs. |
| 2026-12-24 (M6 deployed) | The owner asked for "a mature, professional site for online learning, attending class, publishing information, organizing activities and sharing". Redesigned the hub, the home page and the console, and added classes, events, announcements, the library, the Writing Lab, certificates, search, the calendar, help and insights with module agents in parallel (section 1, M6 rows). One security review and three correctness reviews, all findings fixed. Commit `72540b9`, revision `0000010`. |
| 2026-12-24 (user guide) | The owner asked for a manual on the website for every role, and for proof that it is right. Built `/guide` with five authors; a browser carries out every task (`npm run guide`), which found the first bugs. Two rounds of five independent readers with nothing but the text (about 135 findings), a code review (13 problems) and a check of every claim against the source (20 of about 2,700 weren't exact), all fixed, most of them in the site instead of explained in the guide. Retaking the pictures also showed broken page titles on upright tablets and a broken code on the big screen; both are fixed and tested. Live as revision `0000013`. See the M6.1 rows in section 1. **Next: owner acceptance (checklist in §2).** |
| 2026-12-28 (spring plan) | The owner shared a planning chat for spring 2027 and asked to bring its ideas to the site, to add more learning material from the web, and to deploy. Built M6.2 (section 1). Partners and guests aren't named because nobody has confirmed. The club's contest list and four courses were researched by agents in parallel; the integrator checked the dates and the sensitive lesson. **Next: owner acceptance (checklists in §2).** |
