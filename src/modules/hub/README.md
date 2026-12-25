# Hub module (`hub`) — the member's home base

Milestones **M1** (core) and **M6** (new layout). Owns `src/app/(app)/hub/**` except `hub/calendar` (calendar module) and
`hub/events` (events module), `src/app/(app)/u/[username]/**` and `src/modules/hub/**`.

## Routes

| Route | What it is |
| --- | --- |
| `/hub` | Dashboard, in the order a member needs things: greeting in club time → consent explainer (parent permission pending) → **Happening now** banner → next club meeting + **Your week** (next 7 days from every calendar source) → `top` widgets (announcements) → `main` and `rail` widgets → **Your progress** (private level, streak and next badge) → notifications → "Everything in the club" (`APP_NAV`, live modules only). Handles `?welcome=1` (3-step onboarding dialog; guests see what is open to them), `?denied=1` (toast) and `?passwordChanged=1` (toast), then removes the flag from the URL. Claims the once-a-day check-in reward. |
| `/hub/achievements` | Badge catalog (earned / locked with how-to-earn, only badges that can be earned today), level ladder, every way to earn XP in groups (live `REWARDS` amounts), private XP history from the ledger. |
| `/hub/notifications` | Full list grouped by club day, All / Unread filter (`?filter=unread`), mark one / mark all read (optimistic), keyset "Show older" pagination (`?before=<notification id>`). |
| `/hub/settings` | Display name + avatar (`AvatarPicker`), leaderboard opt-in, theme, link to `/change-password`, account info (username, role, grade, consent status, member since), privacy note. `#avatar` anchors the picker. |
| `/hub/help` | Short answers for the viewer's role (`help.ts`), searchable, each with a link to its task in the user guide. |
| `/u/[username]` | Members-only profile: avatar, display name, @username, role, grade, joined date, badges. Level/XP/streak only for the member themselves and admins (`users.manage`), recent XP only for the member (it gives away quiz scores). Paused accounts 404 for everyone but admins. Never shows emails. |

Every route has a `loading.tsx` skeleton; `/u/[username]` has a `not-found.tsx` that renders inside the shell.

## Data

No tables of its own (`schema.ts` is intentionally empty). Reads/writes the shared core tables through
`src/lib/**` services: `getStats`/`getLedger`/`award`/`setLeaderboardOptIn` (`@/lib/economy`),
`getUserBadges` (`@/lib/badges`), notifications (`@/lib/notifications`, `@/lib/notifications-actions`),
`updateOwnProfile` (`@/lib/auth/accounts`), `audit` (`@/lib/audit`). "Your week" and "Happening now" read
`getUpcoming` from `@/modules/calendar/queries`.

| File | Role |
| --- | --- |
| `config.ts` | `BUILT_MODULES` (= `LIVE_MODULES` in `@/modules/registry`, the single list of shipped modules) and `BADGE_MODULES` (badge → awarding module). |
| `service.ts` | Pure, unit-tested logic: greeting/day part in club time, next-meeting summary + countdown, badge status/progress/next goal, level ladder, XP-guide list, ledger → XP events, club-day grouping, URL param parsing. |
| `queries.ts` | Server-only DAL: `getHubDashboard`, `getAchievements`, `listNotificationsPage`, `getHubSettings`, `findPublicProfile`/`getPublicProfile` (cached), `getProfileView` (decides what a viewer may see), `hasClaimedDailyVisit`. |
| `profile.ts` | Server-only write services: `saveProfile` (sign-up display-name rules + word filter, avatar allow-list, audit on name change), `setLeaderboardPreference`, `claimDailyVisit`. |
| `actions.ts` | Server Actions: `updateProfileAction`, `setLeaderboardOptInAction`, `claimDailyVisitAction`. |
| `shell.ts` | `getShell(user)`: what the frame around the members' pages shows (bell, banner, numbers), with a fingerprint (`state`). `/api/pulse` answers with it, and `KeepFresh` refreshes the page when it changed. |
| `help.ts` | The help topics by role, and `HelpBrowser`'s search. |
| `widgets.tsx` | `HUB_WIDGETS` / `PROFILE_WIDGETS` registries + renderers (see below). |
| `seed.ts` | Dev only: gives the demo accounts the "Welcome Aboard" badge real members get at sign-up (idempotent). |

### Rules worth knowing
- **Daily check-in.** The first `/hub` visit of each club day grants `REWARDS.daily_login` via a client-triggered
  Server Action (`once` per `club_day` ref + the daily cap). It also keeps the weekly streak alive. Guests get nothing.
- **Coins are hidden** (`SHOW_COINS` in the registry) until the games that spend them ship. They still accrue in the
  ledger; write reward text with `rewardText()` from `@/lib/reward-text` so it follows the switch.
- **Audit.** Display-name changes are audited as `user.profile_updated` (meta: `self: true`, `name`,
  `previousName`, `username`) — the same action the admin console uses, so the audit page describes it. Avatar and
  leaderboard changes are personal preferences and are not audited.
- **Rate limits** (per user): profile saves 10/10 min, leaderboard toggles 20/10 min, check-in 20/hour.
- **Privacy.** Stats, streaks and XP history are only fetched when the viewer may see them (`getProfileView`).
  Leaders don't see other members' progress; admins do (clearly labelled "Advisor view"). Widgets receive the signed-in
  viewer, never a profile's user id.

## Adding a module to the hub

1. **Ship it** — add its id to `LIVE_MODULES` in `src/modules/registry.ts`. Its menu entry and hub tile appear, its badges
   and XP rows are listed, and its widgets start rendering. A module that isn't live is not mentioned anywhere.
2. **Add a dashboard widget** (optional) — an async Server Component in *your* module that takes `{ user, now }`:

   ```tsx
   // src/modules/<id>/components/hub-widget.tsx
   export async function MyHubWidget({ user, now }: { user: SessionUser; now: Date }) {
     const data = await getSomething(user, now);
     if (!data) return null; // nothing useful → nothing on the page
     return (
       <HubSection id="my-section" title="Pick up where you left off" href="/learn" linkLabel="All courses">
         <HubCard>…</HubCard>
       </HubSection>
     );
   }

   // src/modules/hub/widgets.tsx
   { id: "learn.continue", module: "learn", area: "main", order: 20, render: (props) => MyHubWidget(props) }
   ```

   - `area: "top"` spans the page under the next meeting (announcements only). `"main"` is the wide column: things to do
     next. `"rail"` is the side column: progress and what's new.
   - Call the component as a function (`(props) => MyHubWidget(props)`), so an error while loading is caught, logged and
     the widget skipped. Lower `order` renders first; optional `permission` hides it from users without it.
   - Each widget streams in its own `<Suspense>`. Show only the viewer's own progress.
3. **Put dated things on the calendar** — export a `calendarSource` (`src/modules/calendar/README.md`). They then show up in
   "Your week" and "Happening now" without any hub change.
4. **Add a profile section** (optional) — same pattern with `PROFILE_WIDGETS`; `render` receives
   `{ viewer, profile, isSelf, canSeePrivate }`. Show only published content (use `visibilityWhere`) and private
   data only when `canSeePrivate`.

`NextMeetingCard` reads the meetings module (`getNextMeetingForUser`: RSVP buttons, anonymous "going" count, check-in call
to action) and the greeting uses `getTaglineMeeting`, so cancelled club days and special meetings read right. Both fall back
to the `CLUB` schedule (`summarizeNextMeeting`) until the meetings table has rows or when it can't be read.

## Tests

`npx vitest run src/modules/hub` — `service.test.ts` (pure logic), `queries.test.ts` (privacy of profile views,
keyset pagination with identical timestamps, dashboard check-in state, XP history), `profile.test.ts` (profile
validation/audit, leaderboard opt-in, daily check-in idempotency), `widgets.test.ts` (which widgets a viewer gets).
`e2e/m3.spec.ts` and `e2e/m6.spec.ts` rely on the section names, so rename them together.
