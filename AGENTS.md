<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Civic Voices — rules for coding agents

**Start here:** [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) (current status, next steps, runbook) and
[`docs/PRODUCT_DESIGN.md`](docs/PRODUCT_DESIGN.md) (product & system design, decision log). Update the status
board and session log in PROJECT_PLAN.md when you finish a milestone.

Read `docs/ARCHITECTURE.md` first. It defines the stack, roles, safety rules, shared services and the module
contract. This file adds working rules for agents building modules in parallel.

## Ground rules

1. **Stay in your lane.** Only create or edit files your task assigns: `src/modules/<id>/**`, your route
   folders under `src/app/**`, and your own tests/content files. Treat everything else as read-only, including
   `package.json`, the lockfile, `next.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`,
   `src/components/ui/**`, `src/lib/**`, `src/db/**`, `src/modules/registry.ts`, `src/modules/seeds.ts`,
   `src/modules/moderation-sources.ts`. If you need a shared change, describe it in your final report.
2. **No installs.** Never run `npm install`/`npx shadcn add`. Everything needed is installed (see `package.json`).
3. **No builds, no commits.** Do not run `next build`, `next dev`, `git commit`, or `git push`. The integrator does.
   The integrator is the owner's main Copilot session. It manages the shared dev server, builds, migrations,
   commits, pushes and deploy checks itself, without waiting for the owner.
4. **Next.js 16 is newer than your training data.** Before using an API, read the guide in
   `node_modules/next/dist/docs/`. Key facts: `params`/`searchParams` are Promises; `cookies()`/`headers()` are
   async; `middleware` is now `proxy.ts`; `revalidateTag(tag, profile)` needs a profile (prefer `revalidatePath`);
   `cacheComponents` is disabled here, so do not use `"use cache"`; never export `runtime`.
   Type page props with the global helpers, e.g. `PageProps<"/forum/t/[threadId]">`.
5. **Server-only code** imports `"server-only"`. Server Actions live in `"use server"` files, validate input with
   zod, authorize with `requireUser`/`requireRole`/`can`, rate-limit writes with `rateLimit`, and return
   `ActionResult` from `@/lib/actions`. Call `revalidatePath` after mutations. In the browser, call them through
   `useActionForm`, `useServerAction` or `tryAction`, so a lost connection never costs anyone what they typed.
6. **Safety rules are non-negotiable** (docs/ARCHITECTURE.md § Safety): moderation status on UGC, ReportButton,
   no DMs, no student uploads, no emails shown, private progress, opt-in leaderboards, consent gating.
7. **Design quality matters.** Use shadcn components from `@/components/ui`, shared pieces from
   `@/components/shared`, design tokens (`bg-background`, `bg-card`, `text-muted-foreground`, `text-primary`,
   `bg-accent`, game colors `bg-sun`/`bg-leaf`/…), `font-display` for headings. Every page needs: a
   `PageHeader`, thoughtful empty states, loading states (`loading.tsx` or skeletons), mobile layout, dark mode,
   keyboard access, and `prefers-reduced-motion` handling. Aim for polished, premium, delightful UI.
8. **Content** is original, age-appropriate, accurate, English. No copyrighted text (song lyrics, book passages,
   proprietary quiz banks). Public-domain historical quotes are fine when attributed.
9. **Everything in the repo is English.** That includes docs, comments, commit messages and content, even when the owner
   chats in Chinese (owner decision 2026-12-06).
10. **The user guide must stay true.** `/guide` (`src/modules/guide`) teaches every role with exact labels and screenshots. If you
    change a label, a page or a flow, `npx vitest run src/modules/guide` may fail: list what changed in your report. The
    integrator updates the texts and carries them out again (`npm run guide`, see the module's README).

## Verifying your work

- Unit/DB tests: put tests in `src/modules/<id>/__tests__/`. Run `npx vitest run src/modules/<id>`.
  For DB tests call `setupTestDb()` from `@/test/db` (each test gets a fresh in-memory PGlite with the full schema; `@/db` points at it) — see `src/test/README.md`.
- Types: `npm run typecheck` (serialized across agents; may wait for a lock). Fix errors in your files; ignore
  errors that are clearly in another agent's in-progress module.
- Lint: `npx eslint src/modules/<id> "src/app/**/<your-route>"`.
- Live check: a shared dev server runs at http://localhost:3000 — do **not** start another one. After changing
  your `schema.ts`, run `npm run db:sync` (serialized `drizzle-kit push` to the dev DB), then `npm run db:seed`.
  Sign in as `admin` (password `SEED_ADMIN_PASSWORD` in `.env.local`) or `member_demo` / `leader_demo` /
  `alumni_demo` / `guest_demo` / `waiting_demo` (waiting for parent consent; password `SEED_DEMO_PASSWORD`). Use the browser tools to screenshot your pages at desktop
  (1280px), tablet (820px) and mobile (390px) widths and fix what looks off.
- Never write logs, screenshots or other output into the project folder while the dev server runs (use `$env:TEMP`):
  Turbopack watches it and recompiles on every write.

## Member feedback loop (integrator only)

Members send site feedback from the **Feedback** button; the integrator session acts as the **AI dev assistant**
that reads and answers it (`src/modules/feedback/README.md`). Module sub-agents never call the agent API.

1. At the start of each session and before each release: `npm run feedback -- list --status needs-reply`
   (production; add `--env local` for the dev DB), then `npm run feedback -- show <n>`. Config lives in
   `%USERPROFILE%\.civic-voices\agent-api.json` (`prod`/`local` profiles with `url` + `token`; never commit it).
2. Answer in the same session: `npm run feedback -- reply <n> --file reply.md [--status planned|in_progress]`, or a
   team-only note with `--internal`. Real bugs go into the next release; bigger ideas go to the PROJECT_PLAN backlog.
3. After the fix is live: `npm run feedback -- status <n> done --message "…"`, then
   `npm run feedback -- draft-update --title "…" --kind fixed --file post.md --items <n>` (an admin publishes it).

Replies go to students (grades 6–11) and are visibly labeled as AI: write in English, warm, short and concrete.
Thank them, say what happens next, never promise dates you can't keep, never ask for personal details, never mention
other members, and never paste secrets or internal links. Don't copy feedback text into GitHub issues, commits or
PRs (the repo is public) — refer to it as "feedback #n".

## Final report (required)

End with: routes added, tables added, actions, seed content, tests (and results), screenshots taken,
known gaps, and any shared-file changes you need the integrator to make.
