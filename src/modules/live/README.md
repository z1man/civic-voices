# Live Quiz

Meeting quizzes built from published Practice quizzes. All room state, membership, answers, timing and
rewards are database-backed; there are no process-local rooms.

## Routes

| Route | Access / purpose |
| --- | --- |
| `/live` | Authenticated `learn.use`; six-digit PIN entry and the viewer's eight most recent rooms. `?pin=012345` prefills the form. |
| `/live/host` | `live.host`; published quiz picker and a per-question time limit of 15, 30, 45, 60, 90 or 120 seconds. |
| `/live/[sessionId]` | The room's host or a previously PIN-joined player; lobby, timed questions, reveals and final results. |
| `/live/[sessionId]?projector=1` | Only the room's host; a separate public-safe DTO and presentation UI, with no private roster/progress. |
| `GET /api/live/[sessionId]` | Independently authenticated polling. `?projector=1` has the same host-only check. JSON 401/403/404/429 failures; `Cache-Control: private, no-store, max-age=0`. |

The room includes optional browser fullscreen, native keyboard-operable answer controls, a server-synced
countdown, and a quiet screen-reader announcement at the final five seconds/deadline. No motion is required.

## Tables

- `live_sessions`: UUID, unique six-digit PIN, cascading host ownership, nullable source quiz FK, immutable
  `HostQuiz` snapshot, state/version, current/revealed question indexes, UTC start/deadline/end times.
- `live_participants`: UUID, cascading session/user FKs, unique `(session_id, user_id)`, private totals and
  persisted reward processing/outcome.
- `live_answers`: UUID, cascading participant FK, unique participant/question and participant/index pairs,
  snapshot question ID, validated answer, correctness, server-computed points and elapsed milliseconds.

The schema is already collected by the shared schema aggregator. Original quiz edits, unpublishing or
deletion cannot alter a room's snapshot. Account deletion cascades its participation; deleting a host removes
their rooms. Foreign-key indexes and data-bound checks are included.

## Module contract

`queries.ts` (server-only):

- `getRecentSessions(viewer: SessionUser): Promise<RecentSession[]>` — own/hosted rooms only; no public discovery.
- `getLiveSession(viewer, sessionId, { projector?: boolean }): Promise<LiveSessionView>` — explicit, disjoint
  `host`, `player` and `projector` DTOs from `types.ts`. Throws `LiveAccessError` (403/404) for denied reads.

`actions.ts` (`"use server"` and server-only):

- `createSessionAction(FormData)` — `{ quizId, timeLimitSeconds }` → `ActionResult<{ sessionId }>`.
- `joinSessionAction(FormData)` — `{ pin }` → `ActionResult<{ sessionId }>`.
- `controlSessionAction(input)` — session, command (`start | reveal | next | finish | cancel`), expected
  version, question index and question ID → `ActionResult<{ sessionId }>`.
- `submitAnswerAction(input)` — session, question index/ID and answer → `ActionResult<{ accepted: true, questionId }>`.
  It does **not** disclose correctness or points.

All actions independently authenticate/authorize, validate with zod, apply DB-backed per-user rate limits
and revalidate the affected paths. Expected `UserFacingError`s become failures; unexpected server errors
propagate. `mutations.ts` provides the separately authorized/validated transactional services used by these
actions and the database tests. There are no unauthenticated write endpoints.

Read-only Practice dependencies:
`listHostQuizzes`, `getQuizForHost`, `gradeQuestion`, `validateAnswer`, `toPublicQuestion`, and their shared
types. Single-choice, exact-set multi-choice, true/false and normalized short answers all work unchanged.

## State, concurrency and reconnects

```
lobby → question → reveal → question (next) → … → reveal (last) → finished
   └────────────── any nonterminal state ─────────────────────→ cancelled
```

- Creation snapshots a non-empty published quiz and uses secure `numericPin(6)` with at most eight
  conflict-safe attempts. PINs remain unique, including historical rooms.
- Only the owning host with `live.host` may transition the room. The host never becomes a competing player.
- New players join only in the lobby, up to 100 players. A saved participant can reconnect in **any** state
  without adding another record or resetting answers. Re-entering one's own host PIN opens the host room.
- Every write locks the room with `FOR UPDATE`; reads take a short shared lock for coherent state/totals.
  Expected version **and** question ID/index reject stale host controls. Matching terminal finish/cancel
  retries are no-ops. Starting needs at least one player.
- PostgreSQL `clock_timestamp()` is read **after** acquiring the lock. Host-selected duration sets the deadline;
  submissions at or after it, after reveal, from another round, or already answered are rejected.
- Correct answers earn `500 + round(500 × (1 − elapsed / duration))` points; incorrect answers earn zero.
  Clients cannot supply score, time, user or participant IDs. The server reuses Practice grading.
- Reaching zero closes submissions even if the host disconnects. **The host explicitly reveals** and advances;
  no browser is required to keep a server deadline accurate. Early close cancels rather than awarding a
  partial-game completion.

## Privacy and rewards

No snapshot/DB row is serialized. Before reveal, polling contains only the current public question, never a
key/explanation/future question. Even the player's own current correctness/points are withheld until reveal.
Cancelling an unrevealed round does not expose them.

Players receive only their own progress; the host's private teaching summary is a separate DTO and
alphabetical list, never a public ranking. Projector responses omit that summary entirely. Final podium
queries filter **before ranking/limiting** by the global `leaderboardsEnabled` setting, user opt-in, eligible
active accounts and actual participation. There are no hidden unopted scores in player/projector JSON.
Finished rooms continue polling so settings/opt-out changes are reflected.

Finishing and rewarding are one transaction. Only participants who actually answered are processed, in
stable user order, with `award(REWARDS.live_quiz, "live_quiz", { db: tx, once: true, refType: "live_session",
refId: sessionId })` and `awardBadge("live-quiz-player", { db: tx })`. The shared services enforce account
eligibility and daily caps. A reward-processing marker also records zero/capped awards. Retries/reconnects
cannot grant again; a failure rolls back finishing. Host lifecycle actions are audited without answer keys,
PINs, emails or private results.

Short answers are private quiz responses, not published UGC. There is no chat, upload, public text feed or
module moderation source.

## Polling and seed

The client polls every 1.5 seconds (5 seconds for closed rooms). It schedules only after the previous request
settles, coalesces refresh requests, aborts on unmount and times out requests after 10 seconds. Recoverable
failures retain the last confirmed state, disable writes and offer retry/backoff; access failures hide the
room. A response's server time and request midpoint provide the clock offset for the deadline display.

`seed.ts` intentionally creates **no rooms or activity in any environment**. Practice supplies the quiz
content. This seed is idempotent and cannot leave open production games.

## Verification and integration

Run:

```powershell
npx vitest run src\modules\live --maxWorkers 1
npx eslint src\modules\live "src\app\(app)\live" src\app\api\live
npm run typecheck
```

Focused tests cover ownership/membership, collisions, snapshots and reconnects, concurrent/stale transitions,
all four grading types, server deadlines, answer replay/forgery, payload privacy, filtered podiums,
concurrent once-only rewards/rollback, cancellation, account deletion, authenticated API responses, and
client polling/answer submission recovery.

Local schema/seed integration and the core host/player browser journey have passed. The integrated
`e2e/m2.spec.ts` creates a staff quiz, joins by PIN in a separate member session, answers all four
question types (including keyboard selection), checks hidden answers/private DTOs, reveals and
finishes, then reloads the saved result. It captures desktop (1280px) and mobile-dark (390px) results.
The tables ship in the release migration `drizzle/0001_m2_learning.sql`. This module requires no
additional registry or shared-service changes.

Manual browser checks for owner acceptance (not automated):

1. Verify timer expiry/late input, stale tabs, early close and private guest/no-answer results.
2. Check full keyboard focus order and optional fullscreen.
3. Use projector mode; confirm private names/progress are absent and podium opt-out/global disable updates.
4. Interrupt the connection and restore it; verify no fake answer/control confirmation or duplicated rewards.
