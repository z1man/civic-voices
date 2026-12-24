# Forum (`forum`)

Members-only, moderated discussions (milestone M3). Categories → threads → flat replies, four friendly
reactions, search, and moderator pin / lock / hide — with the club's safety rules built in.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/forum` | signed-in | Category cards (visible thread count, latest activity), "Latest discussions", search box, guidelines. **Start a discussion** for `content.post`. Moderators see "N forum posts are waiting for a moderator". |
| `/forum/c/[slug]` | signed-in | Pinned first, then newest activity; 20 per page (`?page=`); filters `?view=unanswered` ("No replies yet") and `?view=mine` ("Started by me", includes your pending posts). |
| `/forum/t/[threadId]` | signed-in, `canView` | Opening post, replies (25 per page, `?page=N`, `?page=last`, `?post=<replyId>` opens the page that holds a reply), reactions, Report, author edit/delete, moderator pin/lock/approve/hide/restore, reply composer. |
| `/forum/t/[threadId]/edit` | the author | Edit title + body (re-screened). |
| `/forum/new?category=<slug>` | `content.post` | Category picker (staff-only categories only for `content.moderate`), title, Markdown body. |
| `/forum/search?q=&category=&page=` | signed-in | Published titles, bodies and replies (ILIKE, `%`/`_` matched literally), highlighted matches, category chips. |

Every route has a `loading.tsx`; `/forum/not-found.tsx` covers missing, pending or hidden threads. No route
contains a member's username.

## Tables

- `forum_categories` — `slug` (unique), name, description, Fluent `emoji`, `tone`, `sort`, `staff_only_threads`.
- `forum_threads` — category (restrict), author (cascade), title, body (Markdown), `status` + `flags`, `pinned`,
  `locked`, `reply_count` (published, not-removed replies), `last_activity_at`, `published_at` (first
  publication — rewards and "new activity" happen once), `edited_at`, `deleted_at`.
- `forum_posts` — thread (cascade), author (cascade), body, `status` + `flags`, `published_at`, `edited_at`,
  `deleted_at`.
- `forum_reactions` — `thread_id` (cascade), `target_type` `thread|post`, `target_id`, user, `emoji` from
  `REACTIONS` (thumbs-up, party-popper, light-bulb, sparkling-heart); unique per target + user + emoji.

## Rules

- **Visibility.** Lists use `visibilityWhere` (published for everyone, own items for their author, all for
  moderators); a thread page uses `canView`, so authors see their pending/hidden posts with a `StatusBadge`
  ("Awaiting approval") and a note, other members get the not-found page. Search and the hub widget show
  **published content only**, even to the author.
- **Posting** needs `content.post` (guests, banned and consent-pending accounts read only and see a friendly
  notice). Every write reloads the account from the database, so a stale session can't post after a ban or
  consent change. Staff-only categories take new threads only from `content.moderate`, and those threads
  start **locked**. The old Announcements board is retired (`RETIRED_CATEGORIES`): official news lives in the
  announcements module, so the board takes no new threads and is listed only while it still has some.
- **Replies** need a published, unlocked, not-removed thread. Locked threads still take reactions.
- **Screening.** `screenContent()` on create and edit (title + body). Editing re-screens; a hidden or
  rejected item goes back to `pending` instead of reappearing.
- **Removal by the author.** A published thread that classmates answered keeps its replies under a
  "Removed by the author" placeholder (title/body cleared, reactions dropped, replies closed); otherwise it
  is deleted. A published reply followed by later replies becomes a placeholder; otherwise it is deleted.
  Removing the last reply of a removed thread deletes it. Owners can always remove their own words.
- **Moderation.** Sources `forum_thread` ("Forum discussions") and `forum_post` ("Forum replies") return the
  real `authorId`; `setStatus` only updates forum tables (plus first-publication rewards/notification) and
  re-checks that the actor may moderate. Hide / restore / approve on the thread page go through
  `setContentStatus()` (audit + author notice). Pin and lock are audited (`forum.thread_pinned|unpinned|
  locked|unlocked`). Student leaders never moderate their own posts — only the advisor (admin) can.
  Author deletions are audited (`forum.thread_deleted`, `forum.post_deleted`, no text copied).
- **Rewards** on first publication only: `forum_post` (refType `forum_thread`) and `forum_reply` (refType
  `forum_post`) with `once: true`, plus the `first-forum-post` badge. Hide → restore or edits never pay again.
- **Notifications.** The thread author gets `forum_reply` ("New reply to “…”", link `?post=<id>#post-<id>`)
  when a reply is first published — never for their own reply, and not when they approve it themselves.
- **Rate limits** (per user): new threads 5/10 min, replies 10/10 min, edits 20/10 min, deletes 20/10 min,
  reactions 60/5 min, moderator tools 60/10 min.

## Code map

| File | Role |
| --- | --- |
| `constants.ts` | Client-safe constants (reactions, page sizes, limits). Import-free (loaded by drizzle-kit). |
| `content.ts` | The six categories, the retired board and the dev welcome thread. |
| `service.ts` | Pure helpers: permissions without the DB, reply gate, Markdown → plain text, excerpts, highlight segments, LIKE escaping, paging, links. |
| `validation.ts` | zod schemas for every input. |
| `access.ts` | Account reload + moderator check (server-only). |
| `queries.ts` | Data access layer (see exports below). |
| `mutations.ts` | Transactional write services (create/edit/delete, reactions, pin/lock, `moderateThread`/`moderatePost`). |
| `actions.ts` | Server Actions: zod → `requireUser` → posting gate → `rateLimit` → service → `revalidatePath` → `ActionResult`. |
| `moderation.ts` | `moderationSources` for the admin queue and reports. |
| `components/` | Category cards, thread list/rows, thread view, replies (composer, inline edit, menu), reaction bar, thread form, menus, search form, guidelines, skeletons, hub widget. |

## Exports for other modules

- `components/hub-widget.tsx` → `ForumHubWidget({ user, now }: HubWidgetProps)` (async Server Component):
  "Recent discussions" — the 3–5 latest **published** threads the member can see; `null` when there are none.
- `queries.ts` → `getRecentDiscussions(viewer, limit?)`, `listCategories(viewer)`, `getThread(viewer, id)`,
  `listReplies(viewer, threadId, opts)`, `searchThreads(viewer, q, opts)`, `countPendingForReview(viewer)`.

## Seed

All environments: the six categories by slug (existing rows are never overwritten). Development with demo
accounts: "Welcome! Introduce yourself here" in Introductions by leader_demo, one reply from member_demo
and a 🎉 reaction (fixed ids, created once).

## Tests

`npx vitest run src/modules/forum` — `service.test.ts` (permissions, text helpers, paging) and
`forum.test.ts` (PGlite: visibility of pending/hidden content, guest / consent-pending / banned / stale
sessions, staff-only categories, locked/pending/removed threads, leader-on-own-post moderation, moderation
sources, once-only rewards, reply notifications, removal placeholders, reactions, literal search, seed).
