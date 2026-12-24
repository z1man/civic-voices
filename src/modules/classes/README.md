# Classes module

Small online or in-person classes, end to end: a class with its teachers and students, live sessions with an online
room, materials, assignments that students write and turn in on the site, grading, attendance and a gradebook.
Shipped as M6.

The module has a shared core and two sides that only meet in the tables:

| Path | What |
| --- | --- |
| `constants.ts`, `schema.ts`, `access.ts`, `service.ts` | Core: labels and limits, tables, who may do what, state logic. Both sides build on it. |
| `student/**`, `src/app/(app)/classes/**` | What students see and do |
| `staff/**`, `src/app/admin/classes/**` | The teacher console |
| `components/hub-widget.tsx`, `calendar-source.ts`, `search.ts`, `seed.ts` | Contracts with the rest of the site |

## Routes

### Students

Every page needs a signed-in account. A class someone may not open looks exactly like one that doesn't exist.

| Route | What |
| --- | --- |
| `/classes` | Live sessions first (**Join class**), your classes with the next session and "N to do", classes you teach (**Manage**, **Student view**), to-dos across classes, work returned in the last two weeks, a class-code box, open classes, past classes |
| `/classes/join` (`?code=K7Q2M9`) | Six-slot code form (typed, pasted or from the teacher's QR code), then the class itself before **Join this class** |
| `/classes/[classId]` | Overview: next session, to-dos (missing first), returned work, class updates, about, **Leave class**. Someone who isn't enrolled gets "About this class" when enrollment is open, and "not found" otherwise. |
| `…/sessions`, `…/sessions/[sessionId]` | Coming up and earlier sessions; the classroom page with status, **Join class** (new tab, host name shown), plan, materials, linked assignments, recap and your own attendance |
| `…/assignments`, `…/assignments/[assignmentId]` | Grouped by what is left to do; instructions, due date, points, and the editor (**Turn in**, **Take it back**, **Revise and turn in again**), or the returned score and feedback |
| `…/materials`, `…/materials/[materialId]` | Handouts open here; courses, lessons, quizzes and library resources link inside the site; external links open in a new tab |
| `…/people` | Teachers and classmates |
| `…/grades` | Your returned scores, average and attendance. Teachers are sent to the gradebook instead. |

People who run a class can open the same pages as a preview, with a **Manage** button and without to-dos or grades.

### Teachers (`classes.manage`)

| Route | What |
| --- | --- |
| `/admin/classes` | The classes you teach (the advisor sees all), Active / Draft / Archived, with the next session, students and "N to grade" |
| `/admin/classes/new` | A new draft class. **Follow a course** adds the course and each published lesson as materials. |
| `/admin/classes/[classId]` | Overview: status with its consequences, join card (code, link, QR, new code), next session, work waiting, class updates |
| `…/people` | Roster with attendance and averages; add or remove students and co-teachers |
| `…/sessions`, `…/sessions/[sessionId]` | One session or a weekly series; details, plan, recap, cancel / restore / delete, attendance |
| `…/assignments`, `…/new`, `…/[assignmentId]`, `…/[assignmentId]/edit` | Create, publish and close; every student with their state |
| `…/assignments/[assignmentId]/grade/[userId]` | One student's work next to score and feedback: **Save** is private, **Return to student** isn't |
| `…/gradebook`, `…/gradebook.csv` | Students × assignments with averages; CSV with names, usernames and returned scores, never emails |
| `…/materials`, `…/materials/new`, `…/materials/[materialId]` | Handouts, https links, or something published on the site, for the class or one session |
| `…/settings` | Details, enrollment, size limit; delete |

## Tables

- `classes_classes`: title, summary, description (Markdown), emoji and tone, `status` draft | active | archived,
  `enrollment` open | code | closed, `join_code` (unique), `capacity` (null = no limit), schedule note, usual place and
  online room, `course_id`.
- `classes_members`: one row per class and account, `role` teacher | student. Leaving or being removed deletes the row;
  work and attendance stay and are there again after rejoining.
- `classes_sessions`: title, start and end, own place or online room (else the class's), `plan` and `recap` (Markdown),
  `status` scheduled | cancelled with a reason.
- `classes_attendance`: one row per session and student, present | late | excused | absent, who marked it and when.
- `classes_materials`: `kind` page | link | course | lesson | quiz | resource with `body`, `url` or `href` to match,
  `position`, and an optional session.
- `classes_assignments`: instructions (Markdown), `kind`, `points` (null = feedback only), `due_at`, `allow_late`,
  `allow_resubmit`, `status` draft | published | closed, and an optional session.
- `classes_submissions`: one row per assignment and student: `body` (Markdown), `link_url`, filter `flags`, `status`
  draft | submitted | returned, `attempt` (how often it was turned in), `late`, `score`, `feedback`, and the times it was
  submitted, graded and returned.
- `classes_updates`: teacher posts at the top of the class page, optionally pinned.

## Who may do what

| Account | Can |
| --- | --- |
| Advisor (`classes.manage_all`) | Run every class. Never enrolled as a student. |
| Student leader (`classes.manage`) | Create classes and run the ones they teach. In someone else's class they are an ordinary student. |
| Member, leader, alumni (`rewards.earn`) | Join as a student |
| Waiting for a parent's permission | Join, read everything, attend. Turning in work needs `content.post`, and the page explains why it can't yet. |
| Guest | See what an open class is about. Can't join. |

A teacher who loses the leader role loses the class with it; if they join again, they come back as a student. A student whose
account becomes a guest loses access too, but stays enrolled, so changing the role back restores everything.

## Privacy rules

These hold in the query and service layer, whatever a page does.

- Work, scores, feedback and attendance belong to the student and that class's teachers (and the advisor). Classmates only
  see who is in the class.
- A score or feedback that isn't returned never leaves the database for the student: `student/queries.ts` masks it in SQL.
- Teachers never receive drafts, work that was taken back, or an unfinished revision. They see that there is one, not what
  it says.
- The online room's address is only sent while the room is open. Before that, students see the host name.
- Join codes are shown to teachers only. Student queries never return the class row (`ClassRow`); they return `ClassInfo`.
- A wrong code, a closed class, a draft and an archived class all get the same answer.
- Places, rooms, plans, materials and the roster are for people in the class. The title, summary, description, teachers,
  schedule note and size are what someone who may join can see.
- Ids are always looked up inside the class they are used with.

## States

**Class.** A draft is visible to its teachers only. Active is normal. Archived is read-only: students can look back and
teachers can still grade, but nobody can join, leave or turn in work.

**Session** (`sessionPhase`). `upcoming` → `soon` (the online room is open, 15 minutes before the start) → `live` →
`ended`, or `cancelled`. Pages refresh by themselves when one of these changes (`RefreshAt`).

**Work** (`workState`). *To do* → *Draft saved* → *Turned in* or *Turned in late* → *Returned*. *Missing* is past due and not
turned in, *Closed* was never turned in. Teachers also see *Graded, not returned* and *Taken back* (which still counts as
missing once it is past due).

- **Late** is decided when the work is turned in. The due minute counts as on time: `dueCutoff` is the first moment that is
  late, and everything that compares with a due date or shows one uses it, `isPastDue` or `dueText`. A revision of returned work keeps the answer of the first time, so
  accepting an invitation to revise never marks on-time work late. When a teacher moves the due date later, marks that no
  longer apply are cleared; none are ever added. Once a revision is in, the time of the first version is gone, so its mark is
  cleared when that version was returned before the new due date.
- **Take it back** is possible until the work is returned, unless it couldn't be turned in again (closed, past due without
  late work, or revisions switched off meanwhile). A revision goes back to *Returned* with the grade it had. Once the teacher
  has saved a new private grade for that revision it stays turned in: the returned grade is gone, so there would be nothing to
  go back to.
- **Revising** returned work writes to the same row while `status` stays `returned`: the grade stays visible and nothing
  counts as missing. `updated_at` later than `returned_at` and `graded_at` means there is an unfinished revision
  (`isRevising`, the same rule on both sides). Returning work therefore sets all three times to the same moment, and
  correcting a grade during a revision leaves them alone. When the assignment closes before it is turned in, the page calls it
  "Unfinished revision (not turned in)".
- **To-dos** are things the student can still do. Missing work that can't be turned in anymore is listed under "Not turned
  in", not under "To do".

## Rules

- **Joining** locks the class row, so the size limit is exact. Wrong codes are limited to 10 per 10 minutes and account;
  right ones don't count. Attempts of one account run one after another, so sending many at once doesn't buy extra guesses.
- **Turning in** needs text or an https link. `checkText` runs over it and its flags are stored for the teacher; nothing is
  blocked, because only teachers read it. The first time earns `assignment_submitted` (once per assignment) and the
  `first-assignment` badge.
- **Grading** carries what the teacher's page showed when they started typing: the `attempt`, the grade, and whether the
  student had the work back (`returned`). When any of that has changed, nothing is saved. The one exception is the same
  teacher sending the identical grade again, because the first answer got lost: that succeeds without writing or telling
  anyone twice. A private save only ever touches turned-in work, so it can't change what the student sees; returned work
  changes with an explicit update only. A private grade's `graded_at` is always later than `returned_at`: that is how
  **Take it back** knows about it.
- **Telling the class** replaces a student's unread notice of the same kind about the same session, assignment or class. The
  notices that a session moved, was cancelled or is back on replace each other, and a new place only replaces an older new
  place. A class can send its students 30 notices an hour (`STAFF_LIMITS.noticesPerHour`, counted in the service). Past that
  a teacher's change is refused as a whole, because making it without telling anyone would be worse. The advisor is never
  refused. Cancelling a session has a limit of its own (`cancellationsPerHour`), because students must not turn up for
  nothing. Both still count.
- **Attendance** can be marked from 30 minutes before the start. Present and late earn `class_attend` once per session and
  the `first-class` badge; correcting the mark later keeps them. The rate is present + late out of everything that isn't
  excused, and averages are weighted by points.
- **Nothing a student turned in is ever deleted by a teacher.** Assignments and classes with turned-in work can only be
  closed or archived.
- **Teacher texts** are refused when the filter finds bad language or personal contact details.
- A class always keeps one working teacher.

## Autosave (`student/components/draft-saver.ts`, `use-draft.ts`)

`DraftSaver` is plain TypeScript with its timing under test; the hook connects it to React.

- Saves 1.2 s after a pause, at least every 8 s while typing, on blur, when the tab is hidden and when leaving the page.
  One save at a time.
- A failed save is retried by itself (2, 5, 10, 20, then every 30 s, and when the connection is back). A refused one says
  why and offers **Try again** or **Sign in again**.
- Until a save succeeds, the text is also kept in this browser (`device-copy.ts`: `localStorage`, per account and assignment,
  one entry per open editor) and brought back the next time that account opens the assignment. School computers are shared, so
  a copy goes as soon as its text is saved or turned in, and after 48 hours at most: `ForgetOldCopies` on the class pages
  clears older ones of any account. Leaving with unsaved text asks first.
- A tab can outlive its session, so every save, turn-in and take-back names the account the page was opened with. When
  someone else is signed in by then it is refused, and one student's text never lands in another's work.
- **Two tabs or devices.** The server never replaces text an edit doesn't build on. Every save and turn-in names the versions
  it builds on (`basedOn`: hashes of the text, `workVersion`): the one the server confirmed last, and those sent since whose
  answer never came, so a repeated save or a lost answer isn't a conflict. Anything else gets the stored text back and changes
  nothing.
- After a conflict saving is paused, and the notice "There are two versions of your work" lets the student compare both and
  choose. Leaving without choosing keeps the editor's text on the device; the next visit asks again. The version that wasn't
  chosen stays at hand until the page is left. A page with nothing unsaved is simply out of date: turning in from it is refused
  and it shows the newest text.
- Browsers silently cut off a paste that doesn't fit into the field, so the editor says when that happened.
- `saveDraftAction` never redirects and only revalidates pages when the state of the work changes, so saving doesn't disturb
  someone who is typing.

## Server Actions

All validate with zod, authorize in the service, rate-limit per account and return `ActionResult`.

| Student action (`student/actions.ts`) | Limit |
| --- | --- |
| `joinOpenClassAction(classId)`, `joinWithCodeAction(code)` (redirects to the class) | 20 / 10 min, and 10 wrong codes / 10 min |
| `leaveClassAction(classId)` (redirects to `/classes`) | 20 / 10 min |
| `saveDraftAction({ classId, assignmentId, account, body, linkUrl, basedOn })` | 600 / 10 min |
| `turnInWorkAction(…)`, `takeBackWorkAction({ classId, assignmentId, account })` | 30 / 10 min together |

| Teacher actions (`staff/actions.ts`) | Limit |
| --- | --- |
| Create a class | 20 / h |
| Post an update | 30 / h |
| Edit class, sessions, assignments, materials | 240 / 10 min |
| Add and remove people; search for them | 120 and 240 / 10 min |
| Attendance; grading; gradebook download | 900; 400; 30 / 10 min |
| Everything that notifies the whole class, together | 30 / h per class; never stops the advisor or a cancellation |

## Notifications

| Type | Who hears it |
| --- | --- |
| `class_turned_in` | The class's teachers, or the advisor when it has none. One unread notice per piece of work. |
| `class_work_returned` | The student, also when a returned grade is corrected |
| `class_opened`, `class_added` | Students when their class is published, or when a teacher adds them |
| `class_update` | Active students |
| `class_assignment`, `class_assignment_due` | Active students, when an assignment is published or its due date moves |
| `class_session_moved`, `class_session_place`, `class_session_cancelled`, `class_session_restored` | Active students, while the session is still ahead |
| `class_teacher_added` | The new co-teacher |

Nobody is notified about their own change or about a draft class.

## Audit log

Students: `class.joined`, `class.left`, `class.work_turned_in`, `class.work_taken_back`. Meta never contains the text, the
link or the join code.

Teachers: `class.created`, `details_updated`, `published`, `archived`, `reopened`, `deleted`, `code_changed`; `update_posted`,
`_edited`, `_pinned`, `_unpinned`, `_deleted`; `student_added`, `student_removed`, `teacher_added`, `teacher_removed`;
`sessions_added`, `session_updated`, `session_plan_updated`, `session_recap_updated`, `session_cancelled`,
`session_restored`, `session_deleted`; `attendance_marked`, `attendance_cleared`, `attendance_marked_all`;
`assignment_created`, `_updated`, `_published`, `_closed`, `_reopened`, `_deleted`; `work_graded`, `work_returned`,
`work_updated`; `gradebook_exported`; `material_added`, `_updated`, `_moved`, `_deleted`.

## For other modules

- `ClassesHubWidget({ user, now })` (`components/hub-widget.tsx`): the next session with its room button, work due in the
  next 7 days or missing, and what just came back. Renders nothing without a class.
- `getClassTodos(viewer, { now, days })` (`student/queries.ts`): the viewer's own open work, missing first, then by due date.
  With `days`, only what is due by then or missing.
- `getClassesHome(viewer, now)` (`student/queries.ts`): everything on `/classes`.
- `calendarSource`: sessions (kind `class`, badge "You teach" or the viewer's attendance) and due dates (kind `deadline`,
  badge = state of the viewer's work) of their own classes.
- `searchSources`: `class` (your classes and open ones), `class-session`, `assignment` and `class-material` (inside your
  classes only, and only materials that still open). Work, grades and attendance are never searchable.

## Seed (`seed.ts`, development only, idempotent)

"Speak Up: Public Speaking Lab" (code `SPEAK7`), taught by leader_demo with member_demo enrolled, following
`public-speaking-101`: a past session with attendance, two upcoming ones, a returned and an open assignment, a handout and
a pinned update. Production starts without classes.

## Tests

`npx vitest run src/modules/classes`

- `core.test.ts`: room window, work states and the due minute, averages, codes, access.
- `student.test.ts`: privacy (own work only, grades once returned, room address, join code, outsiders, ids from other
  classes), joining (preview, attempts, size limit, who can), rejoining, drafts, conflicts and lost answers, a tab left open by someone else,
  turning in (rewards and notices once, late, flags), taking back and revising, to-dos, calendar, search.
- `student-draft.test.ts`: autosave timing, retries, two devices (nothing is replaced before the student chose), and the copy on
  the device (own account only, 48 hours, one per tab, gone once saved or turned in).
- `staff-*.test.ts`: who can run a class, status, people, updates, materials, sessions, attendance, notices and their
  limit, assignments, grading, everything that can happen to work while it is being graded, what teachers never see, the
  gradebook and its CSV.
- `staff/__tests__/grading.test.tsx`: the grading form when the work changes while the teacher types.
