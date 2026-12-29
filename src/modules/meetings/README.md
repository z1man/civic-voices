# Meetings module

Club meetings end to end: the term schedule (seeded from `CLUB.schedule` and the plan in `src/config/term-plan.ts`), RSVPs, check-in codes with a QR
projector view, attendance, agendas and minutes, reminders, and the public `/calendar.ics` feed. Shipped as M3.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/meetings` | signed-in (RSVP and check-in need `rewards.earn`) | Next-meeting hero (club-time date, countdown, RSVP buttons, anonymous "N going", **Check in now** while the window is open, Add to calendar), upcoming meetings grouped by month (collapsible), past meetings with **Minutes** links and the member's own attended mark, private attendance summary, "How check-in works", calendar subscribe |
| `/meetings/[date]` | signed-in | Agenda (before), minutes (after), details (location is members-only), RSVP, check-in banner, cancelled state with the reason, Add to calendar |
| `/meetings/check-in` (`?code=K7Q2M9`) | signed-in | Six-slot code form (prefilled from the QR), open-window banner with countdown, success celebration with XP, coins and new badges |
| `/admin/meetings` (`?view=upcoming\|past\|all`) | `meetings.manage` | Today banner, stat cards, term list with going / maybe / present counts, **Add a special meeting**, **Calendar feed** |
| `/admin/meetings/[date]` | `meetings.manage` | Check-in panel (open 15/30/60 min, big code, **Copy check-in link**, **Projector view**, **Close check-in**), attendance roster (filters, search, mark present/absent), agenda and minutes editors, details form, **Send reminder**, calendar + CSV links, cancel / restore / delete (special only) |
| `/admin/meetings/[date]/attendance.csv` | `meetings.manage` | Route handler: CSV export (private, `no-store`, rate-limited 30/10 min, audited) |
| `/calendar.ics` (`?date=YYYY-MM-DD`) | public | iCalendar feed of meetings and public events, or one meeting for "Add to calendar" |

The projector view is a fullscreen dialog with the code, a QR of `<site>/meetings/check-in?code=…`
(`qrMatrix()` from `src/modules/admin/qr.ts`), a live countdown and progress bar, and the checked-in count. It
refreshes every 15 s, closes with Esc, and respects `prefers-reduced-motion`. The site origin comes from
`NEXT_PUBLIC_SITE_URL` (or `SITE_URL`), else the request host (`origin.ts`).

## Tables

- `meetings_meetings` — one row per club day: `date` (`YYYY-MM-DD`, unique), `kind` regular | special, `status`
  scheduled | cancelled, `title`, `starts_at` / `ends_at` (timestamptz, ends after starts), `location`, `agenda` and
  `minutes` (markdown), `cancel_reason`, check-in `code` + `check_in_opened_at` + `check_in_closes_at` (both set or
  both null), `reminder_sent_at`, `created_by`, `edited_by` / `edited_at` (staff edits — the seed never overwrites
  these rows), timestamps.
- `meetings_rsvps` — meeting, user, `response` going | maybe | not_going; unique per meeting + user.
- `meetings_attendance` — meeting, user, `method` code | staff, `checked_in_at`, `marked_by`; unique per
  meeting + user. Deleting a special meeting cascades its RSVPs and attendance (XP already earned stays).

## Rules

- **Privacy.** RSVPs and attendance are private to the member and staff. Members see only anonymous counts
  ("3 going"); the roster, CSV and term overview are staff-only (`assertMeetingStaff`). Member-facing types never
  include the check-in code. Agendas, minutes and non-default locations are members-only; the public calendar lists
  titles and times only.
- **Room.** The database stores the school only. `placeForMembers()` (`place.ts`) adds the room from `CLUB_MEETING_ROOM` for people
  who are signed in, so pages for visitors can't contain it.
- **Who.** RSVP and check-in need `rewards.earn` (members, leaders, alumni, admins — consent-pending members
  included, guests and paused accounts excluded). Staff pages need `meetings.manage`; staff text (titles, locations,
  agendas, minutes, cancel reasons) also needs `content.post` and is rejected if the word/PII filter flags it.
- **RSVP** closes once the meeting ends or is cancelled. `meeting_rsvp` XP is awarded once per meeting for
  going / maybe (`once`, `refType: "meeting"`).
- **Check-in** works only while the window is open and the meeting isn't cancelled. Codes are 6 characters from
  `shortCode()` (typed codes ignore case, spaces and dashes), unique among open windows. Attempts are
  rate-limited to 10 per 10 minutes per member; one attendance per member per meeting (repeat → "already checked
  in"). Staff can open check-in only on the meeting's club day (use **Add a special meeting** for today to rehearse).
- **Attendance by staff** — from the meeting day on; gives the same rewards (once) and notifies the member.
  Marking someone absent removes the record but keeps rewards already earned.
- **Rewards and badges** — `meeting_attend` once per meeting; `first-meeting` on the first attendance;
  `perfect-attendance-month` when a member has attended every non-cancelled meeting of a club-time month that had
  at least two meetings (so it lands when the month's last meeting is attended; re-checked when a meeting is
  cancelled).
- **Cancel / restore** — cancelling needs a reason, closes check-in, is blocked once anyone attended, and notifies
  going / maybe RSVPs; restoring notifies them too. Only special meetings can be deleted.
- **Reminder** — once per meeting, to active going / maybe RSVPs (not the sender).
- **Details** — changing the time or place notifies RSVPs. To move a meeting to another day, cancel it and add a
  special meeting.
- Every staff action is audited: `meeting.created`, `details_updated`, `agenda_updated`, `minutes_updated`,
  `cancelled`, `restored`, `deleted`, `check_in_opened`, `check_in_closed`, `attendance_marked`,
  `attendance_removed`, `reminder_sent`, `attendance_exported` (meta: `date`, `title`, plus `note`, `userId` /
  `username`, `minutes`, `notified`, `rows` where relevant).

## Server Actions (`actions.ts`)

All validate with zod, authorize in the service, rate-limit per member and return `ActionResult`.

| Action | Limit |
| --- | --- |
| `setRsvpAction(meetingId, response)` | 30 / 10 min |
| `checkInAction(state, form)` (`useActionState`) | 10 code attempts / 10 min (inside `checkInWithCode`) |
| `createSpecialMeetingAction`, `updateMeetingDetailsAction`, `updateMeetingNotesAction` (forms) | 10 / h create, 120 / 10 min edits |
| `cancelMeetingAction`, `restoreMeetingAction`, `sendReminderAction` | 120 / 10 min |
| `deleteSpecialMeetingAction` — redirects to `/admin/meetings?deleted=1` (one-time toast) | 120 / 10 min |
| `openCheckInAction(meetingId, minutes)`, `closeCheckInAction` | 40 / 10 min |
| `setAttendanceAction(meetingId, userId, present)` | 400 / 10 min |

## For other modules

- `getNextMeetingForUser(user, now)` (`queries.ts`) → `{ meeting, phase, rsvp, goingCount, checkInOpen, attended,
  number, total, cancelledBefore }` or `null`. Used by the hub's `NextMeetingCard`, which falls back to the
  config-based card (`summarizeNextMeeting()`) when the table is empty or unavailable.
- `getAttendanceSummary(userId, { now })` → `{ attended, held, thisMonth: { key, label, attended, held },
  lastAttended }` — private; show it only to the member and staff.
- `getNextMeetingOverview(now)` → next meeting with going / checked-in counts (admin overview card).
- `MeetingsHubWidget` (`components/hub-widget.tsx`, hub rail) and `MeetingsProfileWidget`
  (`components/profile-widget.tsx`, only when `canSeePrivate`) — both hide themselves until there is something
  to show.
- `seedMeetings(ctx, { schedule, now })` and `buildCalendarFeed({ date })` for tests and scripts.

## Seed (`seed.ts`, all environments, idempotent)

Every `listMeetingDates()` date becomes a regular meeting at the `CLUB.schedule` time and location, with its title from
`src/config/term-plan.ts` and its agenda from `content/meetings/<date>.md` (`content.ts`; insert by date, skip existing). Future
regular meetings that staff never edited are kept in sync (times, location, title, agenda; a date that leaves the schedule is cancelled with "No club meeting this week (school
calendar)." and people who wanted to come get one notification; a date that returns is restored). Past meetings are never touched. Neither are staff-edited rows, except that
"Club meeting", a title nobody chose, becomes the planned one. The log names edited meetings that still take place on a day off. Dev only: a
"going" RSVP from member_demo for the next meeting (no XP).

## Calendar feed (`calendar.ts`)

UIDs stay `civic-voices-meeting-<date>@civicvoices`. Events: "Civic Voices club meeting: <title>" (or "Civic Voices: <title>" for special meetings), times in UTC, the location only when it is the club's usual venue, cancelled
meetings as `STATUS:CANCELLED` with a "Cancelled: " prefix. Never agendas, minutes, reasons or member data.
`SEQUENCE` follows `updated_at` so calendar apps pick up changes. Falls back to `CLUB.schedule` when the database
is empty or unavailable. `?date=` returns one event (404 when there is no meeting that day).

## Tests

`npx vitest run src/modules/meetings` — pure helpers (`service.test.ts`) and DB tests (`meetings.test.ts`):
privacy of RSVPs/attendance and codes, permissions (guest, consent-pending, paused, member vs staff), check-in
window rules and rate limit, rewards once, `first-meeting` and `perfect-attendance-month` (incl. cancellation),
cancel/restore/delete rules, staff attendance, CSV columns (no emails, formula-safe), reminders once,
notifications, next-meeting data, the calendar feed (no private data, fallback) and the seed (idempotent,
reconcile, dev demo).
