# Calendar (`calendar`)

`/hub/calendar` shows everything with a date in one place: club meetings, the member's own classes and due dates, and events.
The hub's "Your week" and "Happening now" use the same data. No tables of its own.

| File | Role |
| --- | --- |
| `sources.ts` | `CALENDAR_SOURCES`: every module's `calendarSource`. Integrator-only. |
| `queries.ts` | `listCalendarItems(viewer, range)` and `getUpcoming(viewer, now)`; a source that fails is logged and skipped. |
| `service.ts` | Pure logic in club time: month grid, day grouping, URL state (`?month=2027-01&view=list&kind=class`). |
| `components/*` | `MonthGrid` (from `md` up), `CalendarRow` (list view, phones and the hub), `YourWeek`. |

## Adding a module

Export a `calendarSource` from `src/modules/<id>/calendar-source.ts` (contract: `src/lib/calendar/types.ts`, example:
`src/modules/meetings/calendar-source.ts`) and register it in `sources.ts`.

- Return items that overlap the range **and** that this viewer may see and cares about: every meeting and published event,
  but only their own classes and assignments. Never other people's data; `badge` is the viewer's own state.
- Deadlines have `endsAt: null` and kind `deadline`. Cancelled things stay on the calendar with `status: "cancelled"`.
- Use club time everywhere (`@/lib/time`, `@/lib/dates`).

The public `/calendar.ics` is separate (`src/app/(site)/calendar.ics`): it contains only what the public schedule and events
pages show, because calendar apps fetch it without signing in.

## Tests

`npx vitest run src/modules/calendar` — month grids across daylight-saving changes, multi-day items, "what's next".
