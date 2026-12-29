# Learn — the civic learning studio

Courses and lessons, private knowledge checks, private lesson notes, certificates, a public catalog and staff
publishing. Guests and consent-pending members may learn. Progress, scores, answers and notes are never public;
there are no student uploads and no discussion here (questions go to Q&A).

## Routes

| Route | Purpose |
| --- | --- |
| `/courses` | Public catalog: every course on the public website, pillar filter, how lessons work, facts for families |
| `/courses/[courseSlug]` | Public course page: what you'll learn, lesson outline, who it's for, sources, Course JSON-LD, join / sign-in (members: **Open the course**) |
| `/courses/[courseSlug]/preview` | The first published lesson, reading only |
| `/certificates` (`?code=`) | Public form to check a certificate code |
| `/certificates/[code]` | Public check: valid, the course and the date. `noindex`, 40 lookups / 10 min per IP |
| `/learn` | Published course library, pillar filters, private progress, next lesson. Tabs: Courses, My learning, Notes |
| `/learn/progress` | My learning: totals, lessons per week, per-course progress, certificates, recent notes |
| `/learn/notes` (`?q=`) | The member's own notes by course, with search, print and delete |
| `/learn/[courseSlug]` | Course overview, ordered lesson path, certificate, practice / ask links, sources |
| `/learn/[courseSlug]/certificate` | The member's own certificate, printable (landscape Letter or A4), or how many lessons are left |
| `/learn/[courseSlug]/[lessonSlug]` | Reader with "On this page", reading progress, notes, activity, server-graded checks, saved feedback, next step, print styles |
| `/admin/courses` | Staff curriculum list, with status and "Public" / "Members only" badges |
| `/admin/courses/new` | Structured course creation |
| `/admin/courses/[courseId]` | Course details, lesson order, publication, the advisor's switch "Show on the public website" |
| `/admin/courses/[courseId]/lessons/new` | Structured lesson/check creation |
| `/admin/courses/[courseId]/lessons/[lessonId]` | Lesson/check editing and publication |

`notes` and `progress` can't be course slugs, and `certificate` can't be a lesson slug (`constants.ts`).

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

## Privacy rules

- **Notes, answers, scores and certificates** belong to the member. No query here returns anyone else's, and there is no
  staff view.
- **Progress** is shown only to its owner. Outside this module, `insights` (advisor only) reads `learn_progress` and
  `learn_course_completions`: club totals on its page, and how many lessons and courses each member finished in the
  audited CSV report. Never answers, scores or notes. The advisor also sees the XP lines "Finished a lesson" and
  "Completed a course" on a member's profile; badges are visible to every signed-in member.
- **Public pages** contain no checks, answers, drafts, unpublished lessons or member data. A course is there only while it
  is published **and** `public_listed`. Then everyone on the internet can read its description, lesson outline, sources
  and whole first lesson.
- **Who decides:** leaders publish courses for members. Whatever anyone on the internet can read is up to the advisor
  (`announcements.publish_public`), as with public news and events (see "Public pages").
- **The certificate check** confirms the course and the date, never a name.
- Deleting an account deletes its progress, completions (so its certificate codes stop working) and notes.

## Persistence

- **`learn_courses`** — stable ID, unique URL slug, unique nullable seed provenance key, metadata,
  pillar/level/tone, sources, order, draft/published status, author and UTC timestamps. `public_listed` (default
  false) puts a published course on the public website as well.
- **`learn_lessons`** — course FK, course-scoped unique slug, ordered reading, canonical check JSON,
  draft/published status, revision and UTC timestamps.
- **`learn_progress`** — unique `(userId, lessonId)`, original revision, canonical score and feedback
  snapshot, immutable first-completion timestamp.
- **`learn_course_completions`** — unique `(userId, courseId)`, the published lesson-ID snapshot and
  first-completion timestamp. This separate milestone prevents re-awarding courses after curriculum
  changes or when a first grant is capped / the learner is a guest. Nullable `certificate_code` (unique) and
  `certificate_title` hold what the certificate shows.
- **`learn_notes`** — unique `(userId, lessonId)`, plain text of 1–5,000 characters. `updated_at` is also the version
  a later save is based on, so the service always writes it in whole milliseconds. A cleared note is a deleted row.

User-owned progress and course milestones cascade on account deletion. Curriculum is shared,
staff-managed material, not personal account data: deleting its author sets `createdBy` to null
instead of deleting courses. Course deletion cascades its lessons/progress, although no delete UI
or action is provided.

Positions are editable positive integers; ties sort by slug. Courses must contain at least one
published lesson to publish. Move a course to draft before hiding its last published lesson.
Saving a published lesson updates it immediately and increments its revision.

## Grading and rewards

`completeLesson(viewer, input)` accepts only the page's `account`, the lesson ID, revision, and one choice index for
every canonical question ID. Unknown/duplicate/missing/out-of-range answers and stale editions fail. So does a page that
was opened with another account: on a shared computer, an old tab must not complete a lesson for whoever signed in since.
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

## Public pages

`public.ts` is the only source for `/courses/**`. Its queries name every column, so checks, answers, drafts, unpublished
lessons, internal ids and member data can't slip into the HTML, and every one of them needs `isPublicCourse` (published
and `public_listed`). A course needs at least one published lesson to appear. Being signed in changes the buttons,
nothing else. Courses that aren't public answer with a real 404 (there is no loading boundary above the detail pages).

What the pages show is the advisor's decision, not only that a course is on them. The rules are in `access.ts`, and
`service.ts` checks them on the reloaded account while it holds the course's lock:

| Change | Course for members | Public course |
| --- | --- | --- |
| Course details, sources, position | leaders | advisor |
| Edit or reorder a published lesson, publish a lesson | leaders | advisor |
| Add or edit draft lessons | leaders | leaders |
| Move a lesson or the course to draft | leaders | leaders |
| `public_listed` on or off (`setCourseListed`), publish a draft that has it on | advisor | advisor |

- Visitors can read the first published lesson in full. When a leader moves it to draft, the next one would take its
  place unread, so the course leaves the public website as well (`leftWebsite`, audited as `learn.course_unlisted`).
- Turning the switch on and publishing take the `version` that was on screen (`courseVersion`, `lessonVersion`). If a
  leader changed the text in between, nothing goes public. `EditorVersion` keeps that version next to the forms:
  every action refreshes the page while the forms keep their text, so only a save moves it, and newer text is offered
  with **Show the new version**.
- The editors show leaders `PublicCourseNote` and disable what they can't change. The publish panel mentions the public
  website only when it is on. The course form ignores `public_listed`.

## Certificates

- A certificate exists only for a row in `learn_course_completions`. `finishCourseIfDone()` (`completion.ts`) creates that
  row with its code, reward and badges in one transaction. It normally runs with the last lesson. When staff hide the only
  lesson a member had left, it runs once on their first visit to the certificate page.
- Codes are `shortCode(8)`, shown as `CV-7KQ2-M9XP` (`certificate-code.ts`). `issueCertificate()` sets a code once
  (`coalesce`), also under concurrent requests, and retries in a savepoint if a code is taken. Completions from before M6 get
  theirs on the first visit.
- The printed title is stored with the code. Renaming or hiding a course later never changes a certificate or its public
  check, and never exposes a draft's new title. The check page links to the course only while the course is public.
- The certificate shows the display name, course, date, club, advisor (from `CLUB`), code and a QR code for the public
  check. The advisor's signature line is left blank for a real signature. The public check never shows a name.
- `print.ts` holds the print styles. Sizes use `--u`, a share of the page's width and height, so any valid name and title
  fit on one page.

## Notes

- Only the owner can read a note. Every query in `notes.ts` filters by the viewer's own id, for managers too, and there is
  no staff view. Notes are not screened or moderated because nobody else sees them. The search source "Your lesson notes"
  returns the viewer's own notes only.
- Every save and delete carries `account`, the member the page was opened for. On a shared computer someone else can be
  signed in by the time an open tab saves. The service refuses it before it reads anything, so the text can't end up in
  their note, and their note can't show up on the old page.
- Creating a note needs a published lesson. Existing notes stay readable, editable and deletable when a lesson is hidden,
  but its title and link are left out until it's back.
- `saveNote()` takes the version the text was based on. If the note changed since (another tab or device), nothing is
  written and the other version is returned, so the member can choose.
- `note-autosave.ts` holds the client rules, without React: save after a one-second pause (at least every ten seconds while
  typing), on blur, when the tab is hidden, when the connection returns and when leaving the lesson; one save at a time;
  retries with growing pauses; no cutting off above the limit. When the member is signed out or someone else is signed
  in, saving stops without retries, the text stays on screen, and the next try comes when they return to the page.
  Unsaved text is also kept in `sessionStorage` (per member and lesson, this tab only) until it's saved, and closing the
  page with unsaved text asks first.
- Autosaves don't revalidate anything, because that would re-render the lesson while someone types. The last save of a
  visit refreshes `/learn/notes` and `/learn/progress`.

## Actions and write services

`actions.ts` exports:

- `completeLessonAction(previous, formData)`
- `saveNoteAction({ lessonId, account, body, basedOn }, leaving?)` → `ActionResult<NoteSaveResult>` (300 / 10 min)
- `deleteNoteAction({ lessonId, account })` (60 / 10 min)
- `createCourseAction(previous, formData)`
- `updateCourseAction(courseId, previous, formData)`
- `createLessonAction(courseId, previous, formData)`
- `updateLessonAction(courseId, lessonId, previous, formData)`
- `setCoursePublicationAction(courseId, status, version, previous, formData)`
- `setCourseListedAction(courseId, listed, version)` (advisor only)
- `setLessonPublicationAction(courseId, lessonId, status, version, previous, formData)`

Editor actions return `ActionResult<{id: string; version?: string}> | null` (`EditorState`); completion returns
`ActionResult<CompletionResult> | null`. `CompletionResult` contains `completion`,
`alreadyCompleted`, `courseCompleted`, `courseJustCompleted`, `rewards: {xp, coins}` (actual
lesson/course grants, not separate badge bonuses), and `badges: BadgeId[]`.

All write inputs are Zod-validated, authorized, and rate-limited per user (completion 30/10 minutes;
management 40/10 minutes). Expected `UserFacingError`s become `fail`; unexpected errors propagate.
Successful mutations revalidate course/lesson/studio and hub routes; completion refreshes layout
reward counters. Reader/editor forms preserve entered values on expected action failures instead
of allowing React's automatic form reset to discard them. Server I/O files import `server-only`.

`service.ts` contains equivalent directly testable services: `completeLesson`, `createCourse`,
`updateCourse`, `createLesson`, `updateLesson`, `setCoursePublication`, `setCourseListed`, and `setLessonPublication`.
Services recheck authorization; writes also verify the current account's permission in the DB.
Management actions audit `learn.course_created`, `learn.course_updated`, `learn.course_published`,
`learn.course_unpublished`, `learn.course_listed`, `learn.course_unlisted` and matching `learn.lesson_*` verbs in the same
transaction.

## Exports for other modules (exact shapes)

```ts
// @/modules/learn/public — server-only, no viewer needed (catalog, home page, sitemap: `/courses/<slug>` with `updatedAt`)
export function listPublicCourses(): Promise<PublicCourseSummary[]>;
// { slug, title, summary, level, pillar, emoji, tone, lessonCount, minutes, updatedAt }
export function getPublicCourse(slug: string): Promise<PublicCourse | null>;
// the summary + { description, sources, lessons: { number, title, summary, minutes }[] }
export function getPublicPreview(slug: string): Promise<PublicPreview | null>;
// { course, lesson: { number, title, summary, minutes, body } }: the first lesson, for `/courses/<slug>/preview`

// @/modules/learn/search — server-only: "Courses", "Lessons" and "Your lesson notes" (the viewer's own) for site search
export const searchSources: SearchSource[];

// @/modules/learn/queries — server-only and private, like the two below
export function getLearningProgress(userId: string, now?: Date): Promise<LearningProgress>;
// { totals: { lessons, minutes, courses, certificates }, courses, coursesLeft, weeks (8), certificates, recentNotes (3) }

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
export function ContinueLearningWidget({ data, showAllLink }: { data: ContinueLearning; showAllLink?: boolean });
```

`getLearningSummary` counts the current library. `getLearningProgress().totals` also keep lessons and courses that staff
have hidden since. Weeks run Monday to Sunday in club time. "Practice this topic" uses a small map from seed key to quiz
slug (`constants.ts`) and shows only while that quiz is published.

`Tone` is the shared `@/lib/tones` type. `lesson.number` is the 1-based published path position.
These trusted server-call APIs **must receive the authenticated viewer's ID**; they are not Server
Actions or public endpoints and do not accept a client-requested profile ID. Missing/paused
accounts produce empty counters / null. No cross-user score/progress query is exposed.

Continuation prioritizes the most recently active unfinished course, then the first unstarted
published course. New learners get a `"start"` suggestion. Fully completed or empty libraries return
null, so a completed learner is never told to continue completed work.

The hub registers `ContinueLearningWidget` in `HUB_WIDGETS`; `learn` is in `LIVE_MODULES` (`@/modules/registry`).
Callers pass only the signed-in `user.id`. Schema exports and seed aggregators include this module.
`PILLAR_LABELS` (`types.ts`) and `LEVEL_LABELS` (`constants.ts`) are client-safe. `classes` reads `learn_courses` and
`learn_lessons` to let a class follow a course.

## Seed behavior

`seed(ctx)` loads and validates every `content/courses/*/course.json` and referenced Markdown file:
ten courses, fifty lessons, 150 checks. Validation covers unique slugs/question IDs, three
checks per lesson, choice/answer bounds, safe bare filenames matching lesson slugs, content sizes,
and HTTPS source links. Resolved file paths must remain in the course folder; symlink escapes are
rejected. All input is validated before importing.

A course and all its lessons import atomically as published content. The first six are on the public website (`public_listed`)
from the start; courses added later begin members-only, and the advisor decides (`PUBLIC_FROM_START` in `seed.ts`).
Stable `seedKey` and slug uniqueness make repeat/concurrent seeds idempotent, including after editor URL changes.
**Existing courses are never updated, republished, or supplemented by routine reseeding.**
Existing editor-created courses sharing a content slug are also left alone. Later curriculum
revisions go through the course studio or an explicit integrator-reviewed migration, not a routine
seed. No fabricated student progress or scores are seeded.

## Verification and integration

```powershell
npx vitest run src/modules/learn --maxWorkers 1
npx eslint src\modules\learn 'src\app\(app)\learn' 'src\app\(site)\courses' 'src\app\(site)\certificates' src\app\admin\courses
npm run typecheck
```

Focused tests cover draft/direct-action visibility, authorization and consent, authoring text
screening and publication re-screening, per-user privacy, canonical
grading, malformed and stale inputs, concurrent and capped rewards, immutable snapshots, badge
milestones, account deletion, transactional audits, seed validation/idempotence, and reader/editor
form behavior. M6 adds: nothing private in the public catalog, the advisor's say over public courses and every change to
them, certificate creation (once, under concurrency and code collisions), ownership and the nameless public check, note
ownership across roles, saves and completions from another account's page, conflicts and hidden lessons, the autosave
rules, and weekly totals across a clock change.

Local schema synchronization and seeding are complete. The integrated `e2e/m2.spec.ts` journey
browser-verifies fresh course/lesson creation and publication, draft isolation, all three checks,
saved completion on revisit, and desktop/mobile-dark layouts against the existing shared server.
The first four tables ship in the release migration `drizzle/0001_m2_learning.sql`. Before release, a fresh
database ran the bundled container migration and production seed twice. M6 adds `learn_notes`, two nullable columns with
a unique index on `learn_course_completions` (`certificate_code`, `certificate_title`), and `learn_courses.public_listed`.
Existing rows stay valid, but start as members only: the release migration sets `public_listed` for the seeded courses.
