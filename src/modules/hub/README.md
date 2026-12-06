# Hub module (`hub`) — the member's home base

Milestone **M1**. Owns `src/app/(app)/hub/**`, `src/app/(app)/u/[username]/**` and `src/modules/hub/**`.

M2 adds private dashboard widgets for course continuation, the daily practice challenge and personal
quiz totals, and speech practice/feedback requests. These queries receive the signed-in viewer's ID,
never a profile URL's user ID. Incoming speech feedback requests link to `/speech/feedback`; private
speech history links to `/speech/log`. No learning scores or progress were added to public profiles.

## Routes

| Route | What it is |
| --- | --- |
| `/hub` | Dashboard: greeting in club time, consent explainer (under-13 + pending), private stats row (level ring, coins, weekly streak, badges), next meeting from `CLUB`, notifications, "how classmates see you" card, recent badges + next badge goal, widget slots, Explore grid of `APP_NAV` with "Coming soon" tiles. Handles `?welcome=1` (3-step onboarding dialog), `?denied=1` (toast) and `?passwordChanged=1` (toast), then removes the flag from the URL. Claims the once-a-day check-in reward. |
| `/hub/achievements` | Badge catalog (earned / locked with how-to-earn, "Opens soon" for unbuilt modules, progress for level/streak badges), level ladder + ways to earn XP (live `REWARDS` amounts), private XP history from the ledger, club-goals placeholder. |
| `/hub/notifications` | Full list grouped by club day, All / Unread filter (`?filter=unread`), mark one / mark all read (optimistic), keyset "Show older" pagination (`?before=<notification id>`). |
| `/hub/settings` | Display name + avatar (`AvatarPicker`), leaderboard opt-in, theme, link to `/change-password`, account info (username, role, grade, consent status, member since), privacy note. `#avatar` anchors the picker. |
| `/u/[username]` | Members-only profile: avatar, display name, @username, role, grade, joined date, badges. Level/XP/coins/streak/recent XP only for the member themselves and admins (`users.manage`). Paused accounts 404 for everyone but admins. Never shows emails. |

Every route has a `loading.tsx` skeleton; `/u/[username]` has a `not-found.tsx` that renders inside the shell.

## Data

No tables of its own (`schema.ts` is intentionally empty). Reads/writes the shared core tables through
`src/lib/**` services: `getStats`/`getLedger`/`award`/`setLeaderboardOptIn` (`@/lib/economy`),
`getUserBadges` (`@/lib/badges`), notifications (`@/lib/notifications`, `@/lib/notifications-actions`),
`updateOwnProfile` (`@/lib/auth/accounts`), `audit` (`@/lib/audit`).

| File | Role |
| --- | --- |
| `config.ts` | **`BUILT_MODULES`** (client-safe) — the single list of shipped modules; `BADGE_MODULES` (badge → awarding module). |
| `service.ts` | Pure, unit-tested logic: greeting/day part in club time, next-meeting summary + countdown, Explore groups, badge status/progress/next goal, level ladder, XP-guide list, ledger → XP events, club-day grouping, URL param parsing. |
| `queries.ts` | Server-only DAL: `getHubDashboard` (incl. the greeting's meeting via `getTaglineMeeting`), `getAchievements`, `listNotificationsPage`, `getHubSettings`, `findPublicProfile`/`getPublicProfile` (cached), `getProfileView` (decides what a viewer may see), `hasClaimedDailyVisit`. |
| `profile.ts` | Server-only write services: `saveProfile` (sign-up display-name rules + word filter, avatar allow-list, audit on name change), `setLeaderboardPreference`, `claimDailyVisit`. |
| `actions.ts` | Server Actions: `updateProfileAction`, `setLeaderboardOptInAction`, `claimDailyVisitAction`. |
| `widgets.tsx` | `HUB_WIDGETS` / `PROFILE_WIDGETS` registries + renderers (see below). |
| `seed.ts` | Dev only: gives the demo accounts the "Welcome Aboard" badge real members get at sign-up (idempotent). |

### Rules worth knowing
- **Daily check-in.** The first `/hub` visit of each club day grants `REWARDS.daily_login` (5 XP + 5 coins) via a
  client-triggered Server Action (`once` per `club_day` ref + the daily cap). It also keeps the weekly streak alive.
  Guests get nothing.
- **Audit.** Display-name changes are audited as `user.profile_updated` (meta: `self: true`, `name`,
  `previousName`, `username`) — the same action the admin console uses, so the audit page describes it. Avatar and
  leaderboard changes are personal preferences and are not audited.
- **Rate limits** (per user): profile saves 10/10 min, leaderboard toggles 20/10 min, check-in 20/hour.
- **Privacy.** Stats, coins, streaks and XP history are only fetched when the viewer may see them
  (`getProfileView`). Leaders don't see other members' progress; admins do (clearly labelled "Advisor view").

## Exports for other modules

```ts
import { HubSection, HubCard, HubSectionSkeleton } from "@/modules/hub/components/hub-section"; // Server Components
import { BUILT_MODULES, isModuleBuilt } from "@/modules/hub/config";                           // client-safe
import type { HubWidget, ProfileWidget } from "@/modules/hub/widgets";
import { getPublicProfile } from "@/modules/hub/queries";                                       // server-only
```

## When your module ships (later milestones)

1. **Mark it built** — add its id to `BUILT_MODULES` in `src/modules/hub/config.ts`. Its Explore tile becomes a link,
   its badges lose the "Opens soon" chip, its rows in "Ways to earn XP" lose "Soon", and its widgets start rendering.
2. **Add a dashboard widget** (optional) — implement it in *your* module, e.g.
   `src/modules/learn/components/hub-widget.tsx`, then register it in `HUB_WIDGETS` (`src/modules/hub/widgets.tsx`):

   ```tsx
   // src/modules/learn/components/hub-widget.tsx (Server Component)
   export function ContinueLearningWidget({ data }: { data: ContinueLearning }) {
     return (
       <HubSection id="learn-continue" eyebrow="Keep learning" emoji="graduation-cap" tone="teal"
         title="Pick up where you left off" href="/learn" linkLabel="All courses">
         <HubCard>…</HubCard>
       </HubSection>
     );
   }

   // src/modules/hub/widgets.tsx
   export const HUB_WIDGETS: readonly HubWidget[] = [
     { id: "learn.continue", module: "learn", area: "main", order: 20,
       render: async ({ user }) => {
         const data = await getContinueLearning(user.id);   // fetch INSIDE render so errors are caught
         return data ? <ContinueLearningWidget data={data} /> : null;
       } },
   ];
   ```

   - `area: "main"` renders in the wide column between "Next club meeting" and "What's new" (things to do next:
     continue learning, daily challenge, RSVP). `area: "rail"` renders in the side column after "Badges"
     (progress and club-wide things: club goals, service hours, farm status).
   - Lower `order` renders first; optional `permission` hides it from users without it.
   - Each widget streams in its own `<Suspense>` with a `HubSectionSkeleton`. If `render` throws, the error is logged
     and the widget is skipped — the hub keeps working. Return `null` when there's nothing useful to show (no empty
     boxes on the dashboard).
   - Keep widgets private-by-default: show only the viewer's own progress.
3. **Add a profile section** (optional) — same pattern with `PROFILE_WIDGETS`; `render` receives
   `{ viewer, profile, isSelf, canSeePrivate }`. Show only published content (use `visibilityWhere`) and private
   data only when `canSeePrivate`.
4. **Next club meeting** (done in M3): `NextMeetingCard` reads the meetings module (`getNextMeetingForUser`: RSVP
   buttons, anonymous "going" count, check-in call to action) and the greeting uses `getTaglineMeeting`, so cancelled
   club days and special meetings read right. Both fall back to the `CLUB` schedule (`summarizeNextMeeting`) until
   the meetings table has rows or when it can't be read.

## Tests

`npx vitest run src/modules/hub` — `service.test.ts` (pure logic), `queries.test.ts` (privacy of profile views,
keyset pagination with identical timestamps, dashboard check-in state, XP history), `profile.test.ts` (profile
validation/audit, leaderboard opt-in, daily check-in idempotency).
