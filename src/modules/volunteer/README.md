# Volunteer module

Verified, youth-friendly volunteer opportunities in Bellevue and the Eastside, a private log of service hours, advisor
approval, and a printable service record. Milestone M3.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/volunteer` | signed-in | Hero with the cooperative club total ("Together we've served N hours", approved hours only, no names), the parent/guardian notice, category chips with counts, "Your age" chips (11–17), listing cards (org, title, ages, location, "Verified Dec 2026", external website link). With an age filter, listings that don't post ages move to an "Ages not posted — check first" group. |
| `/volunteer/[id]` | signed-in (archived: admins only) | Description, "Good to know" notes, at-a-glance facts, "Visit <host>" external button, the member's own hours for this listing, related listings, advisor tools. |
| `/volunteer/hours` | `rewards.earn` (guests see an explanation) | Stats (approved, waiting, next hours badge), "Log new hours" form (`?opportunity=<id>` preselects a listing), the member's entries with status filter chips, edit/delete for pending entries, advisor notes. `?log=<id>` (notification links) highlights the entry; approved entries get a banner and `celebrate("stars")`. |
| `/volunteer/summary` | signed-in | Printable service record of approved hours grouped by organization, with totals, dates, the reviewing advisor and signature lines. School-year chips (Aug–Jul). Print CSS hides the app shell. Shows display name and grade only. |
| `/admin/volunteer` | `volunteer.approve` (admin) | Stats, queue (oldest pending first) and history: Waiting for review / Approved / Not approved / All. Approve (optional note) or don't approve (required note); decisions can be changed later. |
| `/admin/volunteer/opportunities` | admin | Listings manager: Listed / Archived / All, source (content file or staff), entry counts, edit, archive/restore. |
| `/admin/volunteer/opportunities/new`, `/[id]` | admin | Add a staff listing or edit any listing. |

No route contains a member's username.

## Tables

- `volunteer_opportunities` — id slug (pk), org, title, description, category (`environment | community | education | civic | arts | health`),
  `age_requirement` (verbatim), age-filter hints `min_age` (null = not posted, 0 = no minimum), `max_age`, `with_adult_under`,
  location, url, `verified_at` (`YYYY-MM`), notes, `active`, `source` (`content | staff`), `created_by`, `edited_by`/`edited_at`
  (last staff change), timestamps. Listings are archived, never deleted.
- `volunteer_logs` — user, opportunity (nullable, `set null`), organization (copied from the listing or typed), activity, `served_on`
  (date), `hours` numeric(4,2) 0.25–12 in quarter steps (check constraint), reflection, `flags` (word/PII filter, reviewer only),
  `status` (`pending | approved | rejected`), `review_note`, `reviewed_by`, `reviewed_at`, `rewarded_at`, timestamps.

## Rules

- **Private.** Logs are visible to the member and admins (`volunteer.approve`) only. Leaders don't see them. The only shared number
  is the anonymous club total of approved hours.
- **Who logs.** `rewards.earn` (members, leaders, alumni, admins), including consent-pending under-13 members (logs are private,
  not UGC). Guests and paused accounts can't. The account is reloaded on every write.
- **Limits.** No future dates and nothing older than one year (club day, America/Los_Angeles); 0.25–12 hours per entry in quarter
  hours; at most 12 pending + approved hours per member per day; exact duplicates are refused. A per-member advisory lock
  serializes writes so the daily cap can't be raced. Listings picked in the form must still be listed.
- **Editing.** Members edit or delete only pending entries. Reviewed entries stay on the record.
- **Review.** Admins only, never on their own hours (another admin must review). A note is required to not approve. Decisions can be
  changed (approved ↔ not approved); every decision notifies the member and is audited (`volunteer.log_approved`,
  `volunteer.log_rejected`, meta: username, hours, organization, servedOn, from, note, xp/coins). The review console sends the
  entry's `updatedAt` (`version`); an entry the member edited (or another admin decided) after the page loaded is refused.
- **Rewards.** On approval: `REWARDS.volunteer_hours` × hours, rounded (10 XP + 5 coins per hour), `once` per entry with
  `refType: "volunteer_log"`; never taken back when a decision changes, never granted twice. Badges `volunteer-5` and
  `volunteer-20` by total approved hours (idempotent).
- **Notifications.** New log → every admin except the member (`volunteer_new`, links to `/admin/volunteer`). Approved
  (`volunteer_approved`) / not approved (`volunteer_rejected`) → the member, linking to `/volunteer/hours?log=<id>`.
- **Listings.** Admin-only add/edit/archive/restore (audited: `volunteer.opportunity_created|updated|archived|restored`). Staff text
  can't contain emails, phone numbers, social handles or profanity — link to the official page instead. Links must be http(s)
  with no credentials. Ids that would shadow routes (`hours`, `summary`, …) are reserved.
- **External links** open in a new tab with `rel="noopener noreferrer"`, an external-link icon and a screen-reader note that they
  leave Civic Voices. Every list of opportunities shows "Check with a parent or guardian before you sign up".

## Content and seed

`content/volunteer/opportunities.json` (18 listings verified Dec 2026) is validated with zod (`content.ts`). Each listing has the
fields documented in `content/README.md` plus optional age-filter hints derived from the stated requirement:
`minAge` (youngest age allowed at all, `null` when not posted, `0` = no minimum), `maxAge`, `withAdultUnder` (younger volunteers
need an adult). Cards and detail pages always show the organization's own wording.

`seed.ts` (all environments) upserts by id: new listings are added, content listings nobody edited follow the file (e.g. a new
`verifiedAt`), listings staff edited/archived/restored (`edited_at` set) are left alone, and content listings removed from the file
are archived (not deleted). Development only: one pending and one approved (rewarded once) log for `member_demo`, with fixed ids.

## Exports for other modules

```ts
import { VolunteerHubWidget } from "@/modules/volunteer/components/hub-widget";   // async ({ user, now }: HubWidgetProps), rail
import { getVolunteerSummary, getClubImpact, getVolunteerAttention } from "@/modules/volunteer/queries"; // server-only
```

- `getVolunteerSummary(userId)` → `{ approvedHours, approvedCount, pendingHours, pendingCount, rejectedCount, organizations,
  lastServedOn, nextBadge }` — private: pass the signed-in member's own id.
- `getClubImpact({ since? })` → `{ hours, organizations, members, entries }` (approved only, anonymous).
- `getVolunteerAttention(viewer)` → `{ pending, pendingHours } | null` for an admin overview item.

## Files

`constants.ts` (client-safe labels/limits), `service.ts` (pure logic: hours, days, school years, age fit, reward math, record
grouping), `validation.ts` (zod), `access.ts` (account reload + permission gates), `queries.ts` (server-only reads),
`mutations.ts` (server-only writes), `actions.ts` (Server Actions: `logHoursAction`, `updateLogAction`, `deleteLogAction`,
`reviewLogAction`, `saveOpportunityAction`, `setOpportunityActiveAction`; rate limits per user: 20 logs/hour, 60 edits/10 min,
200 reviews/10 min, 60 listing changes/10 min), `revalidate.ts`, `content.ts`, `seed.ts`, `components/`.

## Tests

`npx vitest run src/modules/volunteer` — `service.test.ts` (hours, dates, school years, ages, slugs/links, record grouping, zod
schemas) and `volunteer.test.ts` (seed upsert + staff edits + archiving, filters, listing permissions and contact-detail
blocking, who can log, date rules and the 12-hour limits, duplicates, archived listings, admin notifications, PII flags,
privacy, editing rules, review rewards × hours once, decision changes, audit, badges at 5/20 hours, service record by school
year, dev demo seed idempotency).
