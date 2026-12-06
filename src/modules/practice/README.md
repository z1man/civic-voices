# Practice

M2 quiz library, private practice runs, daily challenges, and staff question-bank editing.

## Routes

- `/practice`: published quiz library, topic/search filters, personal totals and daily challenge.
- `/practice/[quizSlug]`: quiz introduction and start/resume action.
- `/practice/attempt/[attemptId]`: private, resumable player and completed-run review.
- `/practice/daily`: today's challenge, selected in `America/Los_Angeles`.
- `/practice/history`: paginated private history.
- `/admin/quizzes`, `/admin/quizzes/new`, `/admin/quizzes/[quizId]`: structured staff editor.

## Tables

- `practice_quizzes`: published/draft metadata and staff creator.
- `practice_questions`: ordered, validated single/multi/true-false/short-answer definitions.
- `practice_attempts`: immutable question snapshots, server-graded answers and completion rewards.
- `practice_daily_challenges`: one frozen quiz selection per club day.
- `practice_daily_completions`: one credited completion per member per day.

User-owned history cascades on account deletion. Deleting a quiz's creator removes their quizzes;
other members' completed snapshots remain private and reviewable, without a link to a deleted quiz.

## Actions and invariants

`startAttemptAction`, `answerQuestionAction`, and `saveQuizAction` validate inputs, authenticate,
authorize, rate-limit writes, return `ActionResult`, and invalidate affected views.

- A run freezes its questions at the start. Later staff edits cannot change its answers or score.
- The server accepts the current question only. Exact request replays are idempotent; changing an
  already-saved answer is rejected. Completion and shared XP/coin/badge awards are transactional.
- Unanswered questions never expose answer keys or explanations. Submitted answers reveal feedback
  only within their owner's run. Hosts/editors receive keys through separately authorized queries.
- A new daily assignment does not change when more quizzes are published. Completing an old challenge
  after the club-day boundary still earns normal practice rewards, but not a backdated daily bonus.
- Guests and consent-pending members may learn. Guests earn no rewards. Staff edits also require
  confirmed posting permission and reject content flagged by the shared moderation filter.
- Private scores have no public leaderboard. The editor does not expose other members' attempts.
- Completed history remains accessible if a quiz is unpublished; unpublished quizzes cannot be
  started or answered through an unfinished run.

## Shared contracts

`queries.ts` exports:

- `getDailyChallengeStatus(userId, now?)`: `{ dayKey, quiz, completed, attemptId }`.
- `getPracticeSummary(userId)`: `{ attemptsCompleted, quizzesCompleted, correct, total, dailyChallengesCompleted }`.
- `listHostQuizzes(viewer)`: published quiz summaries, guarded by `live.host`.
- `getQuizForHost(viewer, quizId)`: a `HostQuiz` snapshot with all four question types, guarded by `live.host`.

`grading.ts` exports `validateAnswer`, `gradeQuestion`, and `toPublicQuestion` for live quiz reuse.
`types.ts` is client-safe; answer keys are data returned by authorized server code, never a client catalog.

`components/hub-widget.tsx` exports `PracticeHubWidget({ daily, summary })`.
Dashboard callers pass the signed-in member's own ID to private aggregate queries.

## Content and verification

The idempotent seed loads the 10 original quiz files (120 questions) in `content/quizzes`.
It creates missing quizzes in a transaction and does not overwrite staff edits on subsequent runs.

Focused checks:

```powershell
npx vitest run src\modules\practice --maxWorkers 1
npx eslint src\modules\practice "src\app\(app)\practice" src\app\admin\quizzes
npm run typecheck
```

The integrated `e2e/m2.spec.ts` checks have passed against the existing shared development server:
staff quiz creation, all four answer types, keyboard selection, partial-run resume, saved results,
daily completion/history and denial of another member's attempt. Desktop/mobile-dark result
screenshots are captured by the test. The tables ship in the release migration
`drizzle/0001_m2_learning.sql`. Development `db:sync` is never a production migration.
