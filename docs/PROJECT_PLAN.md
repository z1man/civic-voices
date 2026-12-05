# Civic Voices — Project Plan & Status

> **中文概要（下次从这里继续）**
> 1. 先读本文件的「当前状态」和「下一步」，再读 `docs/PRODUCT_DESIGN.md`（设计）和 `docs/ARCHITECTURE.md`（技术约定）。
> 2. 本地开发：启动 Docker 里的 Postgres（`docker start civic-voices-pg`）→ `npm run db:sync` → `npm run db:seed` → `npm run dev`。
> 3. 部署：推送到 `main` 分支即自动测试并部署到 Azure（GitHub Actions + OIDC）。基础设施在 `infra/main.bicep`，
>    密钥参数文件在本机 `C:\Users\xiangz\.civic-voices\azure-params.json`（不进 Git）。
> 4. 多 Agent 并行开发规则见 `AGENTS.md`；每个模块只改自己的目录，共享文件由集成者修改。
> 5. 每完成一个阶段，更新本文件的状态表和「会话日志」。

**Owner:** z1man (GitHub) · **Repo:** https://github.com/z1man/civic-voices · **Local:** `D:\Source\Test\civic-voices`
**Last updated:** 2026-12-04

---

## 1. Current status (update this first)

| Phase | Status | Notes |
| --- | --- | --- |
| 0. Research (design, features, tech) | ✅ Done | Findings captured in PRODUCT_DESIGN.md / ARCHITECTURE.md |
| 1. Scaffold & contracts | ✅ Done | Next 16.4.6, shadcn (radix-vega, all components), deps pinned, registry, stubs, emoji assets, Dockerfile, CI, Bicep |
| 2. Foundation (F1 data/auth/services, F2 design system/shells) | 🔄 In progress | Parallel agents; content A (courses) + content B (quizzes/prompts/data) also running |
| 3. Wave 1 modules | ⏳ Next | site, blog, forum, qa, learn, practice, meetings, speech, admin |
| 4. Wave 2 modules | ⏳ Planned | hub, live, writing, volunteer, yearbook, farm, kitchen, arcade-puzzle, arcade-action |
| 5. Integration & QA | ⏳ Planned | migrations, build, e2e, code/security review, a11y/perf pass |
| 6. Deploy & launch | 🔄 Infra in progress | Bicep deployment to Central US; OIDC + Contributor role done; first app deploy after integration |

### Module status board

Status legend: ⏳ not started · 🔄 in progress · ✅ done · 🧪 needs QA · ⚠️ blocked

| Module | Wave | Status | Owner (agent) | Key routes | Notes |
| --- | --- | --- | --- | --- | --- |
| foundation-data/auth (F1) | 0 | 🔄 | foundation-f1 | `/login`, `/signup`, `/change-password`, `/api/auth`, `/api/health` | DB, Better Auth, services, tests, seed/migrate |
| foundation-design (F2) | 0 | 🔄 | foundation-f2 | shells, `/styleguide` (dev) | tokens, layouts, shared components, GameShell, docs/DESIGN.md |
| content-courses | 0 | 🔄 | content-a | `content/courses/**` | 6 courses × 4–5 lessons |
| content-practice-data | 0 | 🔄 | content-b | `content/{quizzes,speech,writing,arcade,volunteer}` | quizzes, prompts, words, passages, opportunities |
| site | 1 | ⏳ | — | `/`, `/about`, `/schedule`, `/join`, `/faq`, `/guidelines`, `/privacy` | uses `listPublishedPosts` stub contract |
| blog | 1 | ⏳ | — | `/blog/**`, `/studio/blog/**`, `/admin/blog` | must implement `src/modules/blog/queries.ts` contract |
| forum | 1 | ⏳ | — | `/forum/**` | moderation sources, reactions |
| qa | 1 | ⏳ | — | `/qa/**` | accepted answers, helpful votes |
| learn | 1 | ⏳ | — | `/learn/**`, `/admin/courses` | seeds from `content/courses` |
| practice | 1 | ⏳ | — | `/practice/**`, `/admin/quizzes` | seeds from `content/quizzes`; exports for live |
| meetings | 1 | ⏳ | — | `/meetings/**`, `/admin/meetings`, `/calendar.ics` | 21 meetings from `src/config/club.ts` |
| speech | 1 | ⏳ | — | `/speech/**` | uses `content/speech` |
| admin | 1 | ⏳ | — | `/admin`, users, invites, moderation, reports, settings, audit | uses `src/lib/auth/admin.ts`, `moderation/queue.ts` |
| hub | 2 | ⏳ | — | `/hub/**`, `/u/[username]` | aggregates wave-1 exports |
| live | 2 | ⏳ | — | `/live/**`, `/api/live/**` | depends on practice |
| writing | 2 | ⏳ | — | `/writing/**` | can create blog drafts |
| volunteer | 2 | ⏳ | — | `/volunteer/**`, `/admin/volunteer` | uses `content/volunteer` |
| yearbook | 2 | ⏳ | — | `/yearbook/**` | moderated signatures |
| farm | 2 | ⏳ | — | `/farm/**` | owns `src/modules/farm/items.ts` |
| kitchen | 2 | ⏳ | — | `/kitchen/**` | owns `src/modules/kitchen/items.ts` |
| arcade (puzzle) | 2 | ⏳ | — | `/arcade`, `/arcade/[game]` | 2048, minesweeper, sudoku, memory, civicle |
| arcade (action) | 2 | ⏳ | — | game components only | snake, blocks, breakout, typing, gomoku |

### Azure environment

| Resource | Name | Region | Status |
| --- | --- | --- | --- |
| Subscription | `efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e` (Visual Studio Enterprise, tenant `54f23789-…`, account neozhumail@gmail.com) | — | active |
| Resource group | `rg-civic-voices` | westus3 | ✅ |
| Container Registry | `acrcivicpvf5jkqtocrkk` (Basic) | westus3 | ✅ |
| Log Analytics | `log-civic-voices` | westus3 | ✅ |
| Container Apps env | `cae-civic-voices-centralus` | centralus | 🔄 deploying |
| Container App | `ca-civic-voices` | centralus | 🔄 deploying (placeholder image until first CI deploy) |
| PostgreSQL Flexible | `psql-civic-voices-centralus-<suffix>` (B1ms, PG 17, db `civic_voices`) | centralus | 🔄 deploying |
| GitHub OIDC app | `github-civic-voices-deploy` (clientId `69f0ff37-dbad-4222-9e2c-4aaaf8b54cd2`) | — | ✅ Contributor on RG; AcrPush pending |

GitHub repo variables: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`,
`AZURE_CONTAINER_APP` ✅ · `AZURE_ACR_NAME`, `SITE_URL` ⏳ (set from Bicep outputs).

Estimated cost: PostgreSQL B1ms ≈ $16/mo · ACR Basic ≈ $5/mo · Container Apps (0.5 vCPU/1 GiB, min 1 replica)
≈ $5–20/mo · logs small. ⚠️ Visual Studio subscription credits are licensed for dev/test, not production —
move to a paid subscription for long-term production use.

---

## 2. Next steps

1. Finish foundation (F1, F2) → review their reports → run `npm run typecheck`, `npx vitest run`, smoke e2e.
2. Commit foundation (run `node scripts/normalize-lockfile.mjs` first) and push to GitHub.
3. Launch **wave 1** agents (≤7 at a time; RAM is limited) using the playbook in §5.
4. Launch **wave 2** agents after wave-1 exports exist (hub/live depend on them).
5. Integration: `npm run db:generate` (first migration), Dockerfile `COPY content`, add `esbuild` devDependency,
   full build, e2e, code review + security review agents, fix-up agents.
6. Finish Azure: AcrPush role for the OIDC SP, set `AZURE_ACR_NAME` + `SITE_URL`, re-deploy Bicep with
   `image=<acr>/civic-voices:<sha> targetPort=3000 enableProbes=true` after the first image exists.
7. Push to `main` → CI deploy → smoke test → share URL + admin sign-in with the owner (admin must change password).

---

## 3. Backlog (beyond waves)

| Priority | Item |
| --- | --- |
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
- Infra changes:
  ```powershell
  az deployment group create --subscription efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e -g rg-civic-voices `
    -f infra/main.bicep -p "@C:\Users\xiangz\.civic-voices\azure-params.json" -p appLocation=centralus `
    -p image=<acr>.azurecr.io/civic-voices:<sha> targetPort=3000 enableProbes=true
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
