# Announcements module

Official club news (M6): a notice board that knows what each member has opened, a public news page with an RSS feed, and
a staff console to write, schedule and follow up. Every announcement notifies its audience once.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/announcements` (`?category=`, `?page=`) | signed-in | Pinned first, then newest, category chips, unread dots, "N to confirm", **Mark all as read** |
| `/announcements/[slug]` | signed-in, if it's for them | Marks itself read, link button, **I've read this**, newer / older |
| `/news` (`?page=`) | public | Public announcements, then "Stories from members" (`listPublishedPosts`, display names as on the blog) |
| `/news/[slug]` | public | The article, signed by the club, with NewsArticle JSON-LD. **No `loading.tsx`**, so a missing post is a real 404 |
| `/news/feed.xml` | public | RSS 2.0 with the 20 newest, `no-cache` |
| `/admin/announcements` (`?view=scheduled\|drafts\|archived`) | `announcements.publish` | Lists with read and confirmation totals; "Archived" includes expired posts |
| `/admin/announcements/new`, `…/[postId]/edit` | `announcements.publish` | Editor with live preview and a plan of what publishing does. `new` redirects to `?id=<uuid>`, so saving twice makes one draft |
| `/admin/announcements/[postId]` | `announcements.publish` | How it reads, all actions, readers, who hasn't confirmed, site banner |

## Tables

- `announcements_posts`: `slug` (unique), `title`, `summary`, `body` (Markdown), `category`, `audience` public | members |
  leaders, `status` draft | published | archived, `publish_at`, `expires_at`, `pinned`, `needs_ack`, `link_url` /
  `link_label`, `author_id` / `edited_by` (null once the account is gone), `notified_at` + `notified_count`, `closed_at`
  (notices taken back after it expired), `confirm_since` (everyone was asked to confirm again), `edited_at` (last text
  change while live), `version`, timestamps.
- `announcements_reads`: post, user, `read_at`, `acknowledged_at`; unique per post + user.

## Rules

- **Live** means published, `publish_at` has passed and `expires_at` hasn't (`phaseOf`; `liveWhere` is its SQL twin).
- **Visibility is written once**, in `visibility.ts`. Every read outside the console (board, direct link, newer / older,
  hub, counts, search, public news, RSS, sitemap) filters with `visibleTo(viewer | null, now)`. Use it for new ones too.
- **Audiences.** `public`: everyone. `members`: everyone signed in, guests and alumni too. `leaders`: `announcements.publish`.
- **Privacy.** Staff see how many people read a post, never who; names appear only for missing confirmations. Public types
  carry no ids, writers or counts. Reads are recorded in the browser (`MarkRead`), so a prefetch never counts.
- **No job runner.** `runAnnouncementDispatch(now)` does what came due since the last visit and never fails the page. The
  hub widget, both member pages, the admin overview and the staff list and detail pages call it. Posts appear and end on
  time without it; only their notices wait for the next visit.
- **One notice per post.** `claimAndNotify` sets `notified_at` with `update … where notified_at is null returning` in the
  same transaction as the notices, so a second request skips it and a failure rolls both back. It reaches every active
  account in the audience, the author too, except whoever published or last scheduled it (`edited_by`), and never again.
- **Asking again.** When a change matters, staff tick **Ask everyone to confirm again** next to Save (off by default, so a
  typo fix resets nothing). It sets `confirm_since`; older read records stop counting, for readers and in the staff
  totals. Always join `reads` through `countedRead`. **No second notification:** the post is back in the unread count, on
  the hub and on the board, its notice has the new text, and the site banner is there for anything urgent.
- **Nobody counts as having confirmed a text they didn't see.** "I've read this" names the text on screen (`textMark`), and
  an older one confirms nothing. If the first people confirm during an edit, whoever saves had no choice on screen: the
  save then stores nothing (`ConfirmedMeanwhile`) until they pick **Save and ask again** or **Save without asking**.
- **Notices follow the post.** An edit corrects their text (`updateNotices`). A takedown, expiry or narrower audience
  takes them back from everyone who can't open the post anymore (`retractNotices`).
- **Site banner** (`settings.manage`). It belongs to the post it links to (`bannerState`): it follows the title, waits
  hidden while the post isn't out yet, and comes down on takedown, expiry or a leaders-only audience. Words or a style
  changed in Settings stay, other banners are never touched, and `hiddenBannerNote` tells Settings why one is hidden.
- **Lost accounts** (`account-hook.ts`). When whoever scheduled a post (`edited_by`) is deleted or may no longer write it
  (paused, another role, a parent's permission withdrawn), it goes back to Drafts, audited with the advisor as actor, who
  gets one `announcement_unscheduled` notice. Live posts stay.
- **Writing** also needs `content.post`; anything that is or becomes public needs `announcements.publish_public`. Services
  reload the account in the transaction. `checkText` refuses language and contact details (street addresses and the
  advisor's email are fine); links must pass `safeHttpsUrl` or `safeAppPath`. A save from an older `version` is refused,
  except the exact same save sent twice. The editor needs `key={id}` (Next keeps state when only `?id=` changes).
- **Take down and restore.** The slug is fixed once a post has been out. Restoring keeps the original date, or makes a
  draft when the end date has passed. Writers delete their own unseen drafts; only the advisor deletes what has been out.
- Audited as `announcement.*`: `drafted`, `scheduled`, `unscheduled`, `published`, `edited`, `notified` (system), `pinned`,
  `unpinned`, `archived`, `restored`, `deleted`, `banner_shown`, `banner_removed`.

## Server Actions (`actions.ts`)

Per person: save 60 / 10 min, publish or schedule 20 / h, other staff actions 60 / 10 min, read 240 / 10 min, confirm
60 / 10 min. All authorize in the service and return `ActionResult`; field problems come back on their field.

## For other modules

- `listPublicNews({ limit })`, `getPublicNews(slug)`, `listPublicNewsEntries()` (sitemap): safe on signed-out pages.
- `getHubAnnouncements(viewer, now)` (up to 3: unread, to confirm or pinned) and `countUnreadAnnouncements(viewer, now)`.
- `runAnnouncementDispatch(now)`, `dispatchDueAnnouncements(now)` → `{ posts, notified }`, `currentBanner(banner, now)`,
  `hiddenBannerNote(banner, now)`, `accountHook`.
- `AnnouncementsHubWidget`, `searchSources` (type `announcement`), notification type `announcement`.

## Seed

Production: nothing. Development: a pinned post to confirm and a public one, both counted as sent, and a scheduled one.

## Tests

`npx vitest run src/modules/announcements`: pure helpers (`service.test.ts`), the editor (`editor.test.tsx`) and DB tests
(`announcements.test.ts`): visibility by role, time and audience on every path, one notice under concurrent calls, notices
corrected and taken back, confirming again, permissions, lost accounts, versions, dates, private reads, the banner.
