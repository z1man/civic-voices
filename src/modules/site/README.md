# site — public website

The club's public face: an editorial landing page plus About, Schedule, Join, FAQ, Community guidelines,
and Privacy pages, the Open Graph / Twitter brand card, `sitemap.xml`, and `robots.txt`. The public course catalog
(`/courses`), events (`/events`), news (`/news`) and blog (`/blog`) belong to their modules and use this module's
heading, header and SEO helpers. Menus and footer columns are in `src/components/site/site-links.ts`.

**Facts come only from `CLUB` (`src/config/club.ts`).** Never add people, partners, dates, or statistics
that aren't in the config — change the config instead and every page follows.

## Routes

| Route | File | Notes |
| --- | --- | --- |
| `/` | `src/app/(site)/page.tsx` | Hero + next-meeting pass, mission, pillars, the units of the term plan, courses, upcoming public events + latest news (each hidden when empty), meeting facts + term calendar, members-hub preview (`APP_NAV`, live modules only), latest blog posts (hidden when empty), safety promise, FAQ teaser, join band. Organization JSON-LD. |
| `/about` | `src/app/(site)/about/` | Story (from `CLUB.description`), at-a-glance facts, pillars, leadership (advisor + student leader), connections, values, safety. |
| `/schedule` | `src/app/(site)/schedule/` | Next meeting, term progress, every date grouped by month (done / now / next / upcoming / cancelled), "Holidays & changes" (everything that isn't the weekly schedule), add-to-calendar. |
| `/join` | `src/app/(site)/join/` | Who can join, three steps, "Have a code?" GET form → `/signup?code=…`, families box, safety promise, joining FAQ. Shows a notice when `registrationOpen` is off. |
| `/faq` | `src/app/(site)/faq/` | Grouped accordion with topic nav; FAQPage JSON-LD. |
| `/guidelines` | `src/app/(site)/guidelines/` | Community guidelines (kindness, privacy, no personal info, reporting, moderation, consequences). |
| `/privacy` | `src/app/(site)/privacy/` | Plain-language privacy notice for families ("Last updated December 2026"). |
| `/opengraph-image`, `/twitter-image` | `src/app/{opengraph,twitter}-image.tsx` | 1200×630 brand card (`og-image.tsx`). |
| `/sitemap.xml`, `/robots.txt` | `src/app/{sitemap,robots}.ts` | Sitemap = public pages + published courses, public events, news and blog posts (revalidates hourly; a list that can't be read is left out). Robots disallows every members/admin prefix derived from the registry. |

Every route folder has a `loading.tsx` (`SitePageSkeleton`). With pages below it, it's in a group, such as `guide/(index)`: a wrong
address below it then answers with a real 404, because nothing has been sent yet. Public pages are dynamic because the shared
header reads the session.

## Files

| File | What |
| --- | --- |
| `meetings.ts` | `listPublicMeetings(now)` (server-only): the meetings from the database, reduced to what everyone may know. Never the reason of a cancellation; a place only when it's the usual one. Falls back to `CLUB.schedule` when the database can't be read. |
| `schedule.ts` | Pure, client-safe views of such a list in club time: `getMeetingSchedule(now, meetings)` (`past`/`live`/`next`/`upcoming`/`cancelled`, grouped by month), `getNextMeeting(now, meetings)` ("In 12 days", "Tomorrow", "Today", "Happening now"), `termUnits(schedule)` (the term plan matched with the meetings as they are now), `termRangeLabel()`, `termName()`, `excludedMeetingDates()`, `daysOffLabel()`, `meetingMinutes()`, `formatMeetingDate()`. |
| `content.ts` | Shared copy derived from `CLUB`: FAQ groups, safety promises, values, pillar art, `advisorMailto()`. |
| `seo.ts` | `pageMetadata()` (canonical + Open Graph incl. the brand card), `PUBLIC_PAGES`, `membersOnlyPaths()`, JSON-LD builders. |
| `og-image.tsx` | `renderBrandCard()` for the OG/Twitter images (server-only). Fonts are subset from Google Fonts at render time and fall back to the default font when offline; the 3D emoji are WebP, which the renderer can't decode, so the card is vector-only. |
| `components/` | Section components (`home/*`), `NextMeetingTicket`, `TermCalendar`, `TermPlan`/`TermPlanOverview`, `MonthCard`, `PillarRows`, `SafetyPromiseList`, `FaqAccordion`, `JoinBand`, `InviteCodeForm`, `PolicyLayout`/`PolicySection`, `SiteHeading`, `SitePageHeader`, `SitePageSkeleton`, `Reveal`, `JsonLd`. |

## Decisions

- **No tables, actions, or seeds.** The site is read-only; the only form is a GET to `/signup`.
- **Reveal on scroll is progressive** (`Reveal`): content is server-rendered visible; after hydration only
  blocks that start below the fold are hidden and revealed by motion's `inView`. Reduced motion (via
  `MotionConfig`) and no-JS visitors always see everything.
- **The advisor's email address** is behind "Email Ms. Liu" (`mailto:`), and written out in four places where parents need it, because
  a mail link does nothing on many computers: the box for families on `/join`, "Students under 13" on `/privacy`, the card for members who wait for permission, and the user guide. The FAQ doesn't repeat it.
- **"Add to calendar" links to `/calendar.ics`**, which the meetings module serves (plain `<a>`, not `Link`).
- **Members-hub preview tiles are not links** — visitors get one clear CTA (sign in / open hub).
- Courses, events, news and blog posts come from their modules' public queries (`listPublicCourses`,
  `listPublicEvents`, `listPublicNews`, `listPublishedPosts`), which only select what the public may read. A section
  renders nothing when it is empty, and an error in one list never breaks the home page or the sitemap.

## Tests

`npx vitest run src/modules/site` — schedule (statuses, DST, exclusions, labels), sitemap/robots, content
invariants (unique FAQ ids, no email address in the FAQ), and the `Reveal` component.
