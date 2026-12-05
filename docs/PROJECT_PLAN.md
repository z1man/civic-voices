# Civic Voices — Project Plan & Status

> **中文概要（下次从这里继续）**
> 1. 先读本文件的「当前状态」和「下一步」，再读 `docs/PRODUCT_DESIGN.md`（设计）和 `docs/ARCHITECTURE.md`（技术约定）。
> 2. 本地开发：启动 Docker 里的 Postgres（`docker start civic-voices-pg`）→ `npm run db:sync` → `npm run db:seed` → `npm run dev`。
> 3. 部署：推送到 `main` 分支即自动测试并部署到 Azure（GitHub Actions + OIDC）。基础设施在 `infra/main.bicep`，
>    密钥参数文件在本机 `C:\Users\xiangz\.civic-voices\azure-params.json`（不进 Git）。
> 4. 多 Agent 并行开发规则见 `AGENTS.md`；每个模块只改自己的目录，共享文件由集成者修改。
> 5. 每完成一个阶段，更新本文件的状态表和「会话日志」。
> 6. 按里程碑推进（M1→M5，见第 0 节）：每个里程碑完成并部署后**停下来**，把测试清单交给 owner 测试，确认后再做下一个。

**Owner:** z1man (GitHub) · **Repo:** https://github.com/z1man/civic-voices · **Local:** `D:\Source\Test\civic-voices`
**Last updated:** 2026-12-04

---

## 0. Milestones (work one at a time; stop after each for owner testing)

Each milestone ends with: automated checks green → deployed to Azure → PROJECT_PLAN.md updated →
**stop and hand the owner a test checklist** (URLs, accounts, what to try). The next milestone starts only
after the owner has tested and given feedback.

| # | Milestone | Scope | Status |
| --- | --- | --- | --- |
| **M1** | Foundation + public site + accounts + admin + hub core | Design system & shells; public pages (home, about, schedule, join, FAQ, guidelines, privacy); invite-code sign-up, sign-in, password change; admin console (members, invites with QR cards, moderation queue, reports, settings, audit); hub core (dashboard v1, settings with avatar, profile, notifications, achievements); first Azure deploy | ✅ Deployed 2026-12-04 — **awaiting owner testing** |
| **M2** | Learning | Courses (6 courses, 30 lessons) with progress; Practice quizzes + daily challenge + quiz builder; Speech Studio (timer, Table Topics, log, rubric feedback); Live Quiz (Kahoot-style) | ⏳ |
| **M3** | Community & club | Meetings (21 dates, RSVP, code/QR check-in, agenda/minutes, .ics); Forum; Q&A; Blog (public + studio + review); Volunteer hub | ⏳ |
| **M4** | Play | Farm (种菜), Kitchen (做菜), Arcade (10 games), opt-in leaderboards, club goals | ⏳ |
| **M5** | More & polish | Writing Lab, Yearbook (校友录), hub widgets for every module, security/a11y/performance review, launch prep (domain, alerts) | ⏳ |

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
| site | M1 | ✅ | `/`, `/about`, `/schedule`, `/join`, `/faq`, `/guidelines`, `/privacy`, OG, sitemap, robots | + interim `/blog` (coming soon) and `/calendar.ics` (from config) |
| admin | M1 | ✅ | `/admin`, users, invites (+printable QR cards), moderation, reports, settings, audit | leaders can't see reporter identity |
| hub | M1 | ✅ | `/hub`, achievements, notifications, settings, `/u/[username]` | daily visit reward; `HUB_WIDGETS` registry for later modules |
| content-courses | M2 | ✅ | `content/courses/**` | 6 courses × 5 lessons, sources for factual claims |
| content-practice-data | M2–M4 | ✅ | `content/{quizzes,speech,writing,arcade,volunteer}` | on branch `content/m2-data` (543dbe9) — merge into main at M2 start; 10 quizzes×12, 150 topics, 50 prompts, 180+3,129 words, 24 passages, 18 opportunities |
| learn | M2 | ⏳ | `/learn/**`, `/admin/courses` | seeds from `content/courses` |
| practice | M2 | ⏳ | `/practice/**`, `/admin/quizzes` | seeds from `content/quizzes`; exports for live |
| speech | M2 | ⏳ | `/speech/**` | uses `content/speech` |
| live | M2 | ⏳ | `/live/**`, `/api/live/**` | depends on practice |
| meetings | M3 | ⏳ | `/meetings/**`, `/admin/meetings`, `/calendar.ics` | take over interim calendar feed |
| forum | M3 | ⏳ | `/forum/**` | moderation sources, reactions |
| qa | M3 | ⏳ | `/qa/**` | accepted answers, helpful votes |
| blog | M3 | ⏳ | `/blog/**`, `/studio/blog/**`, `/admin/blog` | implement `src/modules/blog/queries.ts` contract; replace interim `/blog` |
| volunteer | M3 | ⏳ | `/volunteer/**`, `/admin/volunteer` | uses `content/volunteer` |
| farm | M4 | ⏳ | `/farm/**` | owns `src/modules/farm/items.ts` |
| kitchen | M4 | ⏳ | `/kitchen/**` | owns `src/modules/kitchen/items.ts` |
| arcade (puzzle) | M4 | ⏳ | `/arcade`, `/arcade/[game]` | 2048, minesweeper, sudoku, memory, civicle |
| arcade (action) | M4 | ⏳ | game components only | snake, blocks, breakout, typing, gomoku |
| writing | M5 | ⏳ | `/writing/**` | can create blog drafts |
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

GitHub repo variables ✅: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`,
`AZURE_CONTAINER_APP`, `AZURE_ACR_NAME`, `SITE_URL`.

Region note: PostgreSQL B1ms is `SkuNotAvailable` for this subscription in westus2/westus3/westus, so the app,
its environment and the database run in **Central US** (`appLocation=centralus`); ACR + logs stay in westus3.

Estimated cost: PostgreSQL B1ms ≈ $16/mo · ACR Basic ≈ $5/mo · Container Apps (0.5 vCPU/1 GiB, min 1 replica)
≈ $5–20/mo · logs small. ⚠️ Visual Studio subscription credits are licensed for dev/test, not production —
move to a paid subscription for long-term production use.

---

## 2. Next steps

1. **Owner tests M1** (checklist above) → apply feedback fixes.
2. **M2 — Learning**: launch agents for `learn`, `practice`, `speech`, `live` (briefs in `docs/AGENT_PROMPTS.md` §M2 —
   expand them first), plus hub widgets for learning; first `git merge content/m2-data` (content B data).
3. Integrate (new migration via `npm run db:generate`), gates, review, push → CI deploy → M2 test checklist → stop.

---

## 3. Backlog (beyond waves)

| Priority | Item |
| --- | --- |
| P1 | **DB network isolation** (security review M1): VNet-integrated Container Apps env + private endpoint for PostgreSQL, remove the `AllowAzureServices` 0.0.0.0 rule (today: strong password + verified TLS only) |
| P1 | **Least-privilege DB role** for the app (today the app uses the server admin login); keep admin for migrations only |
| P1 | Custom domain + managed certificate on Container Apps |
| P1 | School review: privacy notice, consent workflow, moderation plan |
| P1 | Azure Monitor alert on health-check failures; budget alert on the subscription |
| P1 | Database backups policy review (7-day PITR now); export script for advisor |
| P2 | Azure AI Content Safety (F0) as a second moderation signal |
| P2 | Microsoft/Google sign-in for adults (advisor, guests) |
| P2 | Global search (Postgres full-text across forum, Q&A, blog, lessons) |
| P2 | PWA/offline support for the speech timer and games |
| P2 | Spanish/Chinese UI (i18n) for families |
| P3 | Certificates for course completion and service hours |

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

### Deploy

- Normal: push/merge to `main` → GitHub Actions `CI / Deploy` → image in ACR → new Container Apps revision.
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

### Operations

- Logs: Azure Portal → `ca-civic-voices` → Log stream, or Log Analytics `log-civic-voices`.
- Health: `GET /api/health`.
- Reset a member's password: `/admin/users` → Reset password (temporary password, must change on next sign-in).

---

## 7. Session log

| Date | Summary |
| --- | --- |
| 2026-12-04 | Requirements gathered (club site → full platform with learning, community, club ops, games). Research (design/features/tech). Scaffolded Next 16 app, design tokens decided, contracts/registry/stubs, Fluent emoji assets (280), Dockerfile, CI/CD workflow, Bicep. Azure: RG, ACR, Log Analytics, OIDC app + Contributor; PostgreSQL blocked in westus2/3/westus → moved app+DB to Central US. Launched foundation agents F1/F2 and content agents A/B. Created this plan and PRODUCT_DESIGN.md. |
| 2026-12-04 (later) | Owner asked for milestone-by-milestone delivery (stop after each for testing). **M1 shipped**: foundation (F1/F2), site, admin, hub agents; security review (4 medium → fixed/backlogged); container AcrPull via user-assigned identity; DB TLS verify-full; first migration; lint/typecheck/148 tests/build/e2e green locally and in CI; deployed via GitHub Actions OIDC to Container Apps (Central US). Content A (6 courses) committed; content B still running (its files intentionally not committed yet). **Next: owner tests M1 → then M2 (learn, practice, speech, live).** |
