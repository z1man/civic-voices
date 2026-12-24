# Events module

Club events from first idea to recap: workshops, talks, field trips, service projects. Members sign up, wait in line,
help out, check in and suggest events; leaders and the advisor plan and run them; families read about the public ones
on the website. Weekly club meetings are a separate module (`src/modules/meetings`).

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/hub/events` (`?kind=`, `?past=all`) | signed-in | Next event, the member's own events, "Coming up" by month, past events with recaps, most wanted ideas. The kind chips filter and count only the list under "Coming up" (`splitUpcoming`) |
| `/hub/events/[slug]` | signed-in (sign-up needs `rewards.earn`) | Date, place, spots left, **Sign up** / **Join the waitlist** / **Cancel my spot**, online room, helper roles, note for families, recap, **Add to calendar**. Organizers can preview drafts here |
| `/hub/events/[slug]/calendar.ics` | signed-in | One event with its place, never the online room |
| `/hub/events/check-in` (`?code=K7Q2M9`) | signed-in | Six-character code, prefilled from the QR code |
| `/hub/events/ideas` (`?show=open\|planned\|declined\|mine`, `?idea=<id>`) | signed-in (posting needs `content.post`, voting `rewards.earn`) | Suggest, vote, edit or delete your own idea, see the team's answers |
| `/events`, `/events/[slug]`, `/events/[slug]/calendar.ics` | public | Public events only, with Event JSON-LD, the weekly meetings card and a note for families |
| `/admin/events` (`?view=upcoming\|drafts\|past`) | `events.manage` | Today banner, lists with counts, **New event** |
| `/admin/events/new` (`?idea=<id>`) | `events.manage` | New draft, from scratch or from an idea |
| `/admin/events/ideas` (`?show=open\|planned\|declined\|hidden`) | `events.manage` | Plan an idea, answer it, open it again; approve, hide or put back with `content.moderate`. The "Hidden" chip appears once there are hidden or not approved ideas |
| `/admin/events/[eventId]` and `/sign-ups`, `/helpers`, `/check-in`, `/recap` | `events.manage` | Details with live preview, publish, cancel, restore, duplicate, delete; people and waitlist; roles; code, projector and attendance; recap |
| `/admin/events/[eventId]/sign-ups.csv` | `events.manage` | CSV without emails (private, 30 / 10 min, audited) |

The proxy skips paths with a file extension, so the `.ics` and `.csv` handlers check the account themselves. The index
pages sit in `(index)` route groups so that their `loading.tsx` doesn't wrap `[slug]`: a missing public event answers
with a real 404.

## Tables

- `events_events`: slug (unique), texts, kind, look, `audience` members | public, `status` draft | published |
  cancelled, start and end, place (`location_public` default false), `online_url`, `capacity` (null = no limit),
  `waitlist`, `registration_closes_at`, `family_note`, `cancel_reason`, `recap`, check-in code and window,
  `reminder_sent_at`, `version`.
- `events_registrations`: registered | waitlisted | cancelled, one per person and event. `created_at` is the place in line.
- `events_roles`, `events_role_signups`: helper roles with slots, and who took them.
- `events_attendance`: one per person and event, by code or by staff.
- `events_ideas`, `events_idea_votes`: moderated suggestions with an outcome (open | planned | declined) and the team's note.

## Rules

- **Privacy.** Members see counts, never names; a member sees only their own sign-up, place in line and roles. Rosters,
  helper names, codes and the CSV are for organizers. The online room leaves the server only for people with a spot,
  from 15 minutes before the start until the end. A sign-up left over from before an account became a guest never counts
  as a spot (`ownRecords`), so it doesn't open the room.
- **Public pages** (`public.ts`) don't select the room, code, cancel reason, recap or helper names. A place that isn't
  public reads "Location shared with members". Cancelled public events keep their page, marked as cancelled without the
  reason; drafts and members-only events are 404. Recaps are always for members only.
- **Who publishes.** Only the advisor (`announcements.publish_public`) makes an event public, publishes or restores a
  public one, or edits its details once it is live. Leaders still cancel it and run sign-ups, helpers, check-in and the
  recap. A leader's copy of a public event is for members only. Publishing and restoring send the `version` on the
  organizer's screen and are refused when it changed since: nobody puts text online that they haven't read.
- **Spots.** Every change locks the event row and counts after the lock, so capacity is exact when people act at once.
  A free spot goes to the first active person waiting, who is told. Raising the limit fills from the waitlist; the limit
  can't go below the people who have spots. Giving a spot when the event is full raises the limit by one. Signing up
  again starts at the back. Nobody moves up once the event has started.
- **Accounts that change** (`account-hook.ts`, called by `src/lib/auth/admin.ts`). Someone who was changed to guest, or
  paused without an end or past the start, gives up their upcoming spots, places in line and helper roles, is told, and
  the next person moves up; so does the spot of a deleted account. A pause that ends before the event keeps everything.
  The rule is `cannotCome`. Moving an event to a time that falls into someone's pause does the same (`settleSignUps`); the
  list of an event that has started never changes. An event that fails in the hook is logged, and the others go on.
  Nothing runs when a pause ends by itself, so a spot left over for someone waiting is also given when they open the
  event's page (`getEventForMember`) or try to sign up again.
- **Sign-ups** close at the chosen time or at the start; members can cancel until the start. Giving up a spot also gives
  up helper roles, which need a spot.
- **Edits** carry the `version` the editor opened; a mismatch is refused (`EditConflictError`) and nothing is overwritten.
  The form keeps its version from mount and moves it only with its own saves; `EditorContext` passes it, and whether there
  are unsaved changes, to the actions next to the form (restore; duplicate asks first).
- **Addresses** follow the title while the event is a draft, then stay put.
- **Notifications.** Publishing tells every member if the organizer leaves that on, and always the people behind the
  idea. A new time or place, a cancellation and a restore go to everyone signed up or waiting, also during a pause. One
  reminder goes to active people with a spot, and another is possible once the event moves to a different day; a move takes
  unread reminders back. Nothing is sent about an event that is over. Notices are read days later, so they name dates, never
  "tomorrow".
  `sendNotice` replaces an unread notice of the same kind (and link), and "Back on" replaces "Cancelled"; an unread "New
  time" followed by a new place becomes "New time and place". Per event, 6 rounds an hour go to everyone (`NOTICE_ROUNDS`);
  then a new time or place and a restore are refused as a whole. Cancelling, and everything the advisor does, counts too
  but is never refused.
- **Check-in** opens only on the event's club day(s), for 15, 30 or 60 minutes. Ten tries per 10 minutes. No sign-up is
  needed. Organizers can mark people present from the event's day on; removing a mark keeps XP already earned and takes the
  notice about it back. An event can't be cancelled once someone has attended.
- **Rewards.** `event_register` and `event_attend` once per event, within the shared daily caps (10 and 60 XP); badges
  `first-event` and `events-5`.
- **Ideas** go through `screenContent` and the shared moderation queue, which refuses to approve text that changed after
  it was read (checked again with the row locked). Leaders never review their own. Authors can edit until there is an
  answer; an idea that isn't on the board waits for approval after every edit (`statusAfterEdit`). Deleting a draft opens its
  idea again.
  Hiding an idea keeps its answer: organizers find hidden and not approved ideas under "Hidden" only (`listIdeas` with
  `staff`), and an idea that is put back returns to the list and count it came from. Members' lists leave it out; its
  author still sees it, marked.
- **Dates.** Up to 90 days back (for the record) and 400 days ahead, at most 7 days long, 500 spots and 12 roles.
- Text by organizers is refused when the word and privacy filter flags it. Every organizer action is audited as `event.*`;
  planning an idea is `event.created` with its `ideaId`.

## Server Actions (`actions.ts`)

Each one validates, rate-limits per person and returns an `ActionResult`; services reload the account and check it again.
Forms and votes survive a lost connection: the message is shown in place and typed text stays (`useActionForm`,
`useServerAction` and `noAnswerMessage`).

| Actions | Limit |
| --- | --- |
| `signUpAction`, `cancelSignUpAction` | 20 / 10 min |
| `setHelpingAction` | 40 / 10 min |
| `checkInAction` | 10 tries / 10 min (inside `checkInWithCode`) |
| `createIdeaAction` | 5 / h |
| `updateIdeaAction`, `deleteIdeaAction` | 30 / 10 min |
| `voteForIdeaAction`, `moderateIdeaAction` | 60 / 10 min |
| `createEventAction`, `duplicateEventAction` | 20 / h |
| `updateEventAction`, `publishEventAction`, `cancelEventAction`, `restoreEventAction`, `deleteDraftAction`, `saveRecapAction`, `sendReminderAction`, `saveRoleAction`, `deleteRoleAction`, `setIdeaOutcomeAction` | 120 / 10 min |
| `giveSpotAction`, `removeSignUpAction`, `assignHelperAction`, `removeHelperAction` | 200 / 10 min |
| `openCheckInAction`, `closeCheckInAction` | 40 / 10 min |
| `setAttendanceAction` | 400 / 10 min |

## Exports for other modules

- `public.ts`: `listPublicEvents({ limit })`, `getPublicEvent(slug)`, `listPublicEventPaths()` (sitemap),
  `listEventCalendarEntries()` with `eventAttributes(entries, site)` from `calendar.ts` (`/calendar.ics`).
- `EventsHubWidget` (`components/hub-widget.tsx`, registered as `events.upcoming`): "Coming up", up to three events, the
  member's own first; null when nothing is planned.
- `calendarSource`, `searchSources`, `moderationSources` and `accountHook`, registered in the shared registries.

## Seed (`seed.ts`)

Production gets nothing. Development gets a public workshop (12 spots, two helper roles), a past event with a recap and an
idea, all from the demo accounts and without rewards. Running it again adds nothing; the workshop moves to a new date only
when it is over and nobody has edited it.

## Tests

`npx vitest run src/modules/events`: capacity and waitlist, accounts that change, helper roles, the online room,
permissions, versions, notices and their limit, the life of an event, check-in and attendance, ideas and moderation, public
privacy, calendar files, search, seed, the members' list with its filter, the form's values, and the controls without a
connection or with unsaved changes (`controls.test.tsx`).
The test database handles one connection at a time, so these tests can't show true row-lock contention.

For browser tests: wait until the editor is interactive before filling it. Text typed while the page is still starting up
can end up in front of the old value.
