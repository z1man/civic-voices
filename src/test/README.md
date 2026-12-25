# Testing Civic Voices

Vitest runs everything in `src/**/__tests__/**`:

| File | Environment | Use for |
| --- | --- | --- |
| `*.test.ts` | node (project `node`) | services, pure logic, **database tests** |
| `*.test.tsx` | jsdom (project `dom`) | React components (Testing Library) |

```bash
npx vitest run                      # everything
npx vitest run src/modules/forum    # one module
npx vitest run --project dom        # only component tests
```

What the config (`vitest.config.mts`) does for you:

- `@/…` imports resolve like in the app (tsconfig paths).
- `server-only` is stubbed, so server modules can be imported in tests.
- **`@/db` is replaced by a swappable test database** (`src/test/db-module.ts`). Services that
  `import { db } from "@/db"` run unchanged against an in-memory PGlite database — no mocks needed.
- The full schema (auth + core + every module's `schema.ts`) is turned into SQL once per run
  (`src/test/global-setup.ts`), so new tables appear in tests automatically.
- Component tests unmount after each test, and React finishes its work before a file ends (`src/test/dom-setup.ts`).

## Database tests

```ts
import { describe, expect, it } from "vitest";
import { ledger } from "@/db/schema";
import { award, getStats } from "@/lib/economy";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";

const t = setupTestDb(); // a fresh, empty database for EVERY test; `@/db` points at it

describe("forum rewards", () => {
  it("rewards a new thread", async () => {
    const user = await createTestUser(t.db, { role: "member" }); // returns a SessionUser
    await award(user.id, { xp: 3 }, "forum_post");               // uses `db` from "@/db" → t.db
    expect((await getStats(user.id)).xp).toBe(3);
    expect(await t.db.select().from(ledger)).toHaveLength(1);   // or query directly with t.db
  });
});
```

- `setupTestDb()` registers `beforeEach`/`afterEach` hooks (call it once at the top of the file).
  The first database in a file takes ~1–2 s (PGlite boot); each test after that ~0.2 s (clone).
- Need one database shared by several tests? `const db = await createTestDb(); setTestDb(db);` in a
  `beforeAll`, and `await db.$client.close()` in `afterAll`.
- Code that is not wired to `@/db` can take the database explicitly: most services accept
  `{ db }` in their options (e.g. `award(id, amounts, reason, { db: t.db })`).
- Server Actions (`"use server"` files) call `headers()`/`cookies()`/`revalidatePath` and need a
  Next.js request — test the service/query functions they call instead, and cover the action with
  Playwright if needed.

## Factories (`@/test/factories`)

| Helper | Notes |
| --- | --- |
| `createTestUser(db, opts?)` | `{ role, username, displayName, grade, ageBand, consentStatus, banned, xp, coins, leaderboardOptIn, password? }` → `SessionUser`. Under-13 users get `consentStatus: "pending"`. Pass `password` only when you need a real credential account (slower). |
| `createTestInvite(db, opts?)` | Defaults: member role, 1 use, expires in 30 days. |
| `setTestSetting(db, key, value)` | e.g. `setTestSetting(t.db, "premoderation", false)`. |
| `getTestStats(db, userId)` | Raw `user_stats` row. |

## Component tests

```tsx
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
afterEach(cleanup);
it("renders", () => {
  render(<MyCard title="Hello" />);
  expect(screen.getByRole("heading", { name: "Hello" })).toBeTruthy();
});
```

Async Server Components can't be rendered by Vitest — test their data functions instead, and use
Playwright (`npm run e2e`, see `e2e/`) for full pages.

## End-to-end (Playwright)

`npm run e2e` reuses the dev server on http://localhost:3000. Demo accounts come from
`npm run db:seed` (`member_demo`, `leader_demo`, `alumni_demo`; password `SEED_DEMO_PASSWORD`). If
Playwright's bundled Chromium isn't installed, run with `PLAYWRIGHT_CHANNEL=chrome` (or `msedge`).
Never change the demo accounts' passwords — other agents sign in with them.

`e2e/m2.spec.ts` (M2 learning journeys, also run by CI) signs in as all three demo accounts and creates staff
fixtures: a course and lesson, a quiz, a live room and a speech log. Afterward, it unpublishes the course and quiz,
closes the room and deletes the log. Learning history and rewards earned by demo accounts remain. It refuses to run
unless the site is on localhost and `DATABASE_URL` points at a local `civic_dev` or `civic_ci` database. Traces are
off in that file because it types passwords. Desktop and mobile-dark screenshots go to `test-results/`. To test a
production build without stopping the dev server, follow "Release rehearsal" in `docs/PROJECT_PLAN.md`.

`e2e/feedback.spec.ts` (also run by CI) signs in as `member_demo`, `leader_demo` and the admin
(`SEED_ADMIN_PASSWORD`), sends feedback from the topbar, replies/notes/plans it as the advisor, checks privacy,
calls the agent API when `AGENT_API_TOKEN` is set, publishes an update, then deletes what it created. It allows six
feedback submissions per member per hour — clear `rate_limits` rows with keys `feedback:%` in the dev DB if you rerun
it often.

`e2e/m3.spec.ts` (M3 community journeys, also run by CI) uses the three demo accounts, the admin and a signed-out
visitor. It runs a special meeting's check-in (skipped when another meeting is already scheduled today or after 23:30
club time), a moderated forum discussion, a Q&A answer that gets accepted, a blog post through review → publish →
unpublish, and volunteer hours the advisor approves, then checks the hub widgets. It works with pre-moderation on or
off (leader_demo approves whatever waits) and deletes what it creates, except one approved 0.25-hour volunteer log for
`member_demo` per run (members can't delete reviewed entries) and the rewards earned. Between local reruns, clear the
`meetings:%`, `forum:%`, `qa:%`, `blog:%` and `volunteer:%` rows of `rate_limits`.

Optimistic buttons (reactions, RSVPs, helpful marks) update before the server answers. After clicking one, wait for
the confirmation (`aria-busy` gone, or the live-region message) before `reload()`/`goto()`, or the navigation cancels
the save and the next assertion fails only on fast production builds.
