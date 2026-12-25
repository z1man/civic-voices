# Speech Studio

Private, moderated speaking practice for M2. There are no recordings, uploads, direct messages, public
progress feeds, aggregate rubric grades, or speech leaderboards.

## Routes

- `/speech`: studio overview and the signed-in user's private summary.
- `/speech/timer`: timestamp-based start/pause/resume/reset timer, ten supplied presets, bounded custom
  timing, text-labelled lights, grace period, and fullscreen projector view. Fullscreen failures are
  explained inline; intervals/listeners and owned fullscreen state are cleaned up on unmount.
- `/speech/topics`: 150 original prompts, category/level filters, non-repeating draw and reset. Filters
  preserve the seen-card set for the current visit. Prompts can open directly in the timer.
- `/speech/log`: paginated **own** speech logs, never other members' progress.
- `/speech/log/new`, `/speech/log/[logId]`, `/speech/log/[logId]/edit`: private CRUD, explicit reviewer
  invitations/revocation, and structured feedback.
- `/speech/feedback`: only the viewer's active invitations on approved speeches.
- Module loading and non-disclosing not-found states cover all routes. The app's shared error boundary
  handles unexpected server failures.

## Tables

All IDs are UUID strings. User-owned foreign keys cascade; all timestamps use time zones (UTC storage).

| Export | SQL table | Notes |
| --- | --- | --- |
| `speechLogs` | `speech_logs` | Owner, title, preset, date/duration, reflection, moderation flags/status, reward marker; owner/date and status/time indexes. |
| `speechFeedbackRequests` | `speech_feedback_requests` | Unique `(logId, reviewerId)`; revocation and one-time feedback reward markers; reviewer/activity index. |
| `speechFeedback` | `speech_feedback` | One review per request, real author ID, seven validated rubric choices, glow/grow/example, moderation; author and status/time indexes. |

The entered speech date is a **club-local calendar date**, represented as noon in `America/Los_Angeles`
and stored as its UTC instant, not as an exact claimed start time. Duration is a bounded self-report
(1–7,200 whole seconds). A stable form UUID makes create retries idempotent.

## Private sharing and moderation

- A new log is private, even when its moderation status says **Published**. This status means approved,
  not public. Only its speaker and authorized moderators can read it by default.
- The speaker may explicitly invite up to five other active accounts with `content.post` permission.
  The chooser exposes display names/usernames only. Invitation shares the whole log, including its
  reflection, and grants one structured review; it is contextual collaboration, not a message channel.
- Guests and consent-pending accounts can use timer/topics, but cannot create/edit text or invite/review.
  Services reload current account eligibility; a stale session cannot bypass a new ban or consent change.
  Owners can still delete their text or revoke sharing when posting permission is lost.
- An invited reviewer can open only a published log and only their own review. They never see other
  reviewers' published or pending work. The speaker sees **published** feedback only; pending, hidden,
  and rejected feedback stays with its author and moderators, also when the speaker is a student leader
  (`canModerateSpeech`). A speaker cannot review their own speech.
- Reviewers can always delete their feedback. A published review is removed. One that wasn't approved leaves an
  empty, hidden row, so writing it again goes to a moderator instead of straight to the speaker (`feedbackHasWords`
  keeps that row out of every list).
- Revocation removes invitation-based read/write access immediately. Existing feedback remains for the
  speaker and moderators. Reinviting reuses the request; moderators retain independent safety access.
- Editing re-screens all text. Editing hidden/rejected content resubmits it as pending, never silently
  bypassing the moderator's decision. If a log becomes unpublished, reviewers lose its context.
- Exported `moderationSources` types are **`speech_log`** and **`speech_feedback`**. Both return the actual
  author ID. The shared queue and the mutation services both enforce no student-leader self-moderation.
  Safety moderation is available through the shared queue, not bespoke unaudited controls.
- User changes, invitations, and defensive source-level moderation are audited transactionally without
  copying private text into audit metadata. The shared queue additionally records its standard audit
  entry and moderator note. Notifications are generic, never copies of private or unapproved content.
- Every log/review view has a status badge, and the shared `ReportButton` unless it's the viewer's own.

## Actions and services

`actions.ts` exports:

- `createSpeechLogAction`, `updateSpeechLogAction` (form state + FormData).
- `deleteSpeechLogAction(id)`.
- `requestSpeechFeedbackAction` (form state + FormData).
- `revokeSpeechFeedbackRequestAction({ logId, requestId })`.
- `saveSpeechFeedbackAction` (form state + FormData; the authenticated reviewer's own review only).
- `deleteSpeechFeedbackAction(id)` (author-only).

All validate with zod, require an authenticated user and appropriate permissions, rate-limit writes,
map expected `UserFacingError` to `ActionResult`, and revalidate speech/hub/moderation paths. Unexpected
failures propagate. `mutations.ts` rechecks authorization and validation inside reusable services.

First publication awards shared `REWARDS.speech_logged` or `REWARDS.feedback_given` using `once: true`
references and `{ db: tx }`; private content, rewards, badges, notifications, and audit are transactional.
Persistent markers prevent later edits/republishing from retrying a reward that was daily-capped.
Deleting/recreating feedback or revoking/reinviting cannot reward the same request twice.
Badges: `first-speech` at first publication, `speeches-5` at five distinct published logs, and
`feedback-giver` at five distinct published reviews. The client timer never awards anything.
Rubric choices must match all seven supplied criteria at levels 1–4; no total score or reward input
is accepted.

## Content, seeds, and hub contract

`content.ts` validates and bundles the original read-only `content/speech/*.json`: ten presets, 150 Table
Topics across seven categories, and seven rubric criteria with glow/grow/example guidance. The idempotent
`seed({ log })` reports readiness; file-backed content needs no duplicate database tables. No invented
student activity is seeded.

`queries.ts` exports **`getSpeechSummary(userId: string): Promise<SpeechSummary>`**:

```ts
type SpeechSummary = {
  totalSpeeches: number;
  totalDurationSec: number;
  publishedFeedbackReceived: number;
  openFeedbackRequests: number;
  latestSpeech: { id: string; title: string; spokenAt: Date } | null;
};
```

This is a **server-only, trusted private-hub contract**: pass the authenticated user's own ID, never an
ID from URL/form input. There is no public summary endpoint. The hub composes the private speech widget
from this contract. Additional exported read types: `SpeechLog`, `SpeechFeedback`,
`SpeechLogDetail`, `FeedbackView`, `ReviewerOption`, `SpeechRequest`, `ReviewInvitation`.

## Validation

- `npx vitest run src/modules/speech --maxWorkers 1`: timing boundaries, suspended-tab catch-up,
  fullscreen errors/cleanup, deck uniqueness, input bounds; isolated PGlite ownership, consent,
  invitations/revocation, moderation visibility, self-moderation, cascades, duplicate/capped rewards,
  milestone badges, transaction rollback, and private summaries.
- `npx eslint src/modules/speech "src/app/(app)/speech"`
- `npm run typecheck` (serialized repository script).

Local schema/seed integration is complete. The integrated `e2e/m2.spec.ts` browser journey has passed
against the existing shared server: non-repeating topics, timer controls, private log approval,
an invited non-staff review, feedback moderation, invitation revocation and denied private access.
It also captures desktop/mobile-dark feedback screenshots and removes its test speech afterward.
The tables ship in the release migration `drizzle/0001_m2_learning.sql`.
