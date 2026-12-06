# Learn — the civic learning studio

M2 curriculum, lesson reading, private knowledge checks, and staff publishing. All content is
members-only; guests and consent-pending members may learn. No public progress, scores, student
uploads, discussion, or learner-authored content is introduced.

## Routes

| Route | Purpose |
| --- | --- |
| `/learn` | Published course library, pillar filters, private progress, next lesson |
| `/learn/[courseSlug]` | Course overview, ordered lesson path, sources |
| `/learn/[courseSlug]/[lessonSlug]` | Markdown reader, activity, server-graded checks and saved feedback |
| `/admin/courses` | Staff curriculum list |
| `/admin/courses/new` | Structured course creation |
| `/admin/courses/[courseId]` | Course details, lesson order, publication |
| `/admin/courses/[courseId]/lessons/new` | Structured lesson/check creation |
| `/admin/courses/[courseId]/lessons/[lessonId]` | Lesson/check editing and publication |

Every page and action authorizes itself. Managers (`can(viewer, "courses.manage")`) can preview drafts
in the reader; members cannot list, open, or submit them. Even managers cannot complete draft
previews. Both the course and lesson must be published.

Curriculum **writes additionally require `assertCanPost`**, including for leaders awaiting parent
consent. The current account's permission and consent are rechecked under a transaction-held shared
lock, so a stale approved session cannot bypass a newly pending consent status. Read/learn access is
unchanged for consent-pending accounts.

Course and lesson creation/edits run all authored text through shared `checkText`: slugs, titles,
summaries, descriptions, lesson bodies, source titles/URLs, and check IDs/prompts/choices/explanations.
Flagged language or contact details are rejected with an explicit `UserFacingError`, not saved or
silently published. This module has no moderation-source queue. Publication re-screens stored
content (including a course's published lessons); moving flagged content back to draft remains
possible for an authorized, consent-cleared manager.

The route roots provide loading, not-found, and retryable error states. The reader uses native
labelled radio groups, keyboard-friendly links, token-based light/dark styling, and responsive
layouts. New animations are avoided; progress/skeletons respect reduced motion.

## Persistence

- **`learn_courses`** — stable ID, unique URL slug, unique nullable seed provenance key, metadata,
  pillar/level/tone, sources, order, draft/published status, author and UTC timestamps.
- **`learn_lessons`** — course FK, course-scoped unique slug, ordered reading, canonical check JSON,
  draft/published status, revision and UTC timestamps.
- **`learn_progress`** — unique `(userId, lessonId)`, original revision, canonical score and feedback
  snapshot, immutable first-completion timestamp.
- **`learn_course_completions`** — unique `(userId, courseId)`, the published lesson-ID snapshot and
  first-completion timestamp. This separate milestone prevents re-awarding courses after curriculum
  changes or when a first grant is capped / the learner is a guest.

User-owned progress and course milestones cascade on account deletion. Curriculum is shared,
staff-managed material, not personal account data: deleting its author sets `createdBy` to null
instead of deleting courses. Course deletion cascades its lessons/progress, although no delete UI
or action is provided.

Positions are editable positive integers; ties sort by slug. Courses must contain at least one
published lesson to publish. Move a course to draft before hiding its last published lesson.
Saving a published lesson updates it immediately and increments its revision.

## Grading and rewards

`completeLesson(viewer, input)` accepts only the lesson ID, revision, and one choice index for every
canonical question ID. Unknown/duplicate/missing/out-of-range answers and stale editions fail.
The server derives the score; there is no client-supplied score or answer key.

Trying all three checks completes a lesson even when answers are incorrect. Readers receive only
`{id, prompt, choices}` before completion. All three explanations and correct answers are returned
only after a valid complete submission, or from that learner's own saved snapshot. Staff editors
can access canonical checks, but never a list of other learners' scores or answers.

The completion transaction locks the learner's account (`FOR NO KEY UPDATE`) and takes a shared
course lock. Staff mutations lock the course before changing it or its lessons. The learner lock
serializes concurrent lesson/course finishes, including the three-course badge. DB uniqueness is
an additional invariant. Progress, milestone, ledger, badge, and notification writes share the
transaction, including the shared services' nested transactions.

First lesson completions use `award(..., REWARDS.lesson_complete, "lesson_complete",
{db: tx, once: true, refType: "lesson", refId: lesson.id})`; course grants use
`REWARDS.course_complete`, `"course_complete"`, and `"course"` / `course.id`. Badges use
`awardBadge(..., {db: tx})`: `first-lesson`, `course-complete`, `three-courses`.
Shared caps and guest restrictions apply. A replay returns the original snapshot with zero new
rewards; it does not regrade, change timestamps, or backfill a previously capped/guest grant.

The course milestone records the published curriculum at the first qualifying lesson completion.
New lessons can appear as unfinished work without removing that milestone or re-awarding the
course. Hiding content does not erase progress. Summary counters describe the **current published
library**, not historical reward eligibility.

## Actions and write services

`actions.ts` exports:

- `completeLessonAction(previous, formData)`
- `createCourseAction(previous, formData)`
- `updateCourseAction(courseId, previous, formData)`
- `createLessonAction(courseId, previous, formData)`
- `updateLessonAction(courseId, lessonId, previous, formData)`
- `setCoursePublicationAction(courseId, status, previous, formData)`
- `setLessonPublicationAction(courseId, lessonId, status, previous, formData)`

Editor actions return `ActionResult<{id: string}> | null` (`EditorState`); completion returns
`ActionResult<CompletionResult> | null`. `CompletionResult` contains `completion`,
`alreadyCompleted`, `courseCompleted`, `courseJustCompleted`, `rewards: {xp, coins}` (actual
lesson/course grants, not separate badge bonuses), and `badges: BadgeId[]`.

All write inputs are Zod-validated, authorized, and rate-limited per user (completion 30/10 minutes;
management 40/10 minutes). Expected `UserFacingError`s become `fail`; unexpected errors propagate.
Successful mutations revalidate course/lesson/studio and hub routes; completion refreshes layout
reward counters. Reader/editor forms preserve entered values on expected action failures instead
of allowing React's automatic form reset to discard them. Server I/O files import `server-only`.

`service.ts` contains equivalent directly testable services: `completeLesson`, `createCourse`,
`updateCourse`, `createLesson`, `updateLesson`, `setCoursePublication`, and `setLessonPublication`.
Services recheck authorization; writes also verify the current account's permission in the DB.
Management actions audit `learn.course_created`, `learn.course_updated`, `learn.course_published`,
`learn.course_unpublished` and matching `learn.lesson_*` verbs in the same transaction.

## Hub integration exports (exact shapes)

```ts
// @/modules/learn/queries — server-only
export type LearningSummary = {
  totalCourses: number;
  completedCourses: number;
  inProgressCourses: number;
  totalLessons: number;
  completedLessons: number;
};
export function getLearningSummary(userId: string): Promise<LearningSummary>;

export type ContinueLearning = {
  course: { id: string; slug: string; title: string; emoji: string; tone: Tone };
  lesson: { id: string; slug: string; title: string; minutes: number; number: number };
  completedLessons: number;
  totalLessons: number;
  href: string;
  mode: "start" | "continue";
};
export function getContinueLearning(userId: string): Promise<ContinueLearning | null>;

// @/modules/learn/components/hub-widget — Server Component
export function ContinueLearningWidget({ data }: { data: ContinueLearning });
```

`Tone` is the shared `@/lib/tones` type. `lesson.number` is the 1-based published path position.
These trusted server-call APIs **must receive the authenticated viewer's ID**; they are not Server
Actions or public endpoints and do not accept a client-requested profile ID. Missing/paused
accounts produce empty counters / null. No cross-user score/progress query is exposed.

Continuation prioritizes the most recently active unfinished course, then the first unstarted
published course. New learners get a `"start"` suggestion. Fully completed or empty libraries return
null, so a completed learner is never told to continue completed work.

The hub registers `ContinueLearningWidget` in `HUB_WIDGETS` and lists `learn` in `BUILT_MODULES`.
Callers pass only the signed-in `user.id`. Schema exports and seed aggregators include this module.

## Seed behavior

`seed(ctx)` loads and validates every `content/courses/*/course.json` and referenced Markdown file:
six courses, thirty lessons, ninety checks. Validation covers unique slugs/question IDs, three
checks per lesson, choice/answer bounds, safe bare filenames matching lesson slugs, content sizes,
and HTTPS source links. Resolved file paths must remain in the course folder; symlink escapes are
rejected. All input is validated before importing.

A course and all its lessons import atomically as published content. Stable `seedKey` and slug
uniqueness make repeat/concurrent seeds idempotent, including after editor URL changes.
**Existing courses are never updated, republished, or supplemented by routine reseeding.**
Existing editor-created courses sharing a content slug are also left alone. Later curriculum
revisions go through the course studio or an explicit integrator-reviewed migration, not a routine
seed. No fabricated student progress or scores are seeded.

## Verification and integration

```powershell
npx vitest run src/modules/learn --maxWorkers 1
npx eslint src\modules\learn 'src\app\(app)\learn' src\app\admin\courses
npm run typecheck
```

Focused tests cover draft/direct-action visibility, authorization and consent, authoring text
screening and publication re-screening, per-user privacy, canonical
grading, malformed and stale inputs, concurrent and capped rewards, immutable snapshots, badge
milestones, account deletion, transactional audits, seed validation/idempotence, and reader/editor
form behavior.

Local schema synchronization and seeding are complete. The integrated `e2e/m2.spec.ts` journey
browser-verifies fresh course/lesson creation and publication, draft isolation, all three checks,
saved completion on revisit, and desktop/mobile-dark layouts against the existing shared server.
The tables ship in the release migration `drizzle/0001_m2_learning.sql`. Before release, a fresh
database ran the bundled container migration and production seed twice.
