# Blog

The club's public blog (M3). It is the only place where student writing is visible to everyone on the
internet, so every post goes through a reviewer before it goes live. Members write in **Blog Studio**, a
student leader or the advisor reviews in **Blog review**, and approved posts appear at `/blog` with the
writer's **display name only**. Readers can't comment, and covers are emoji, so there are no uploads.

## Routes

- `/blog` (public, in the `(index)` route group with its own `loading.tsx`): the newest post as a featured
  card, a 3-column grid, topic chips (`?tag=<id>`, with counts), pages (`?page=`), an RSS link and a
  "Write for us" band.
- `/blog/[slug]` (public): the post (Markdown), byline, reading time, topics, copy-link, JSON-LD
  `BlogPosting` (no author name), `ReportButton` for signed-in readers, and "More from the club" streamed
  in a `Suspense`. Unknown, unpublished or hidden slugs return a **real 404**. Don't add a
  `loading.tsx` above this page: once streaming starts, `notFound()` can only send a 200.
- `/blog/feed.xml` (public): RSS 2.0 with the 20 newest posts. Writers appear as display names in
  `<dc:creator>`. `Cache-Control: public, max-age=300`, and a 503 if the database is down.
- `/studio/blog` (members): my posts grouped by status, the 4-step workflow and empty states.
- `/studio/blog/new`, `/studio/blog/[postId]`: the editor (title, optional summary, Markdown body,
  cover emoji + color, up to 3 topics, live card preview, sticky save bar, Ctrl+S, unsaved-changes guard).
  It can be edited while the post is a draft or has changes requested. Otherwise you get a read-only
  status view with Withdraw, Delete and "Ask to take it down".
- `/admin/blog` (`blog.publish`): review list with filters (In review, Changes requested, Published,
  Not published), a banner for takedown requests, and a "Hidden by a moderator" badge on reported posts
  that were hidden.
- `/admin/blog/[postId]`: the reviewer's page, with a preview as it will read on the blog, automatic-check
  flags, author chip and the decision panel (Publish, Request changes, Decline, View on the blog, Edit post,
  Unpublish, Restore). `/admin/blog/[postId]/edit` is the staff editor for a live post (its slug stays the
  same).
- Every route has a loading state and a non-disclosing not-found state. The one exception is
  `/blog/[slug]`, which has no route-level loading state so it can return a real 404. Its "More from the
  club" list streams in behind a skeleton.

## Table

| Export | SQL table | Notes |
| --- | --- | --- |
| `blogPosts` | `blog_posts` | Title, excerpt, Markdown body, cover emoji/tone, topic ids (`text[]`), `author_id` (cascade), editorial `status`, `moderation_status`, screening `flags`, review note/reviewer/time, `submitted_at`, `published_at` (first publication), `slug` (unique, set at first publish), reading minutes, `source` (`studio`/`writing_lab`) + `source_ref`, `takedown_requested_at`. |

## Workflow

`draft` → **submit** (at least 200 characters of text) → `in_review` → `published`, `changes_requested`
(a 10–1000 character note) or `declined` (final, and the writer can delete it).

- Writers can **withdraw** a post from review back to draft, and **delete** any unpublished post.
  A live post can't be deleted. Writers **ask to take it down** (once), which notifies reviewers and
  shows a banner.
- **Unpublish** moves a live post to `changes_requested`, so the writer can fix and resubmit. The note is
  optional; nothing is written in the reviewer's name. Did the writer ask for it? Then the post is their
  private `draft` again, reviewers can't open it anymore, and the reviewer lands on
  `/admin/blog?takendown=1`. Republishing keeps the slug and the first `published_at`.
- **Publish** carries the `updatedAt` the reviewer read (`version`, required from the review console): if
  the writer withdrew and resubmitted in between, it's refused with "This post changed since you opened it".
- Slugs are made from the title at first publish (`uniqueSlug`, retried on a unique-constraint race).
- Limits: title 3–120, summary 220, body 20,000 characters, 3 topics, and 30 open drafts per writer.

## Permissions and privacy

- Writing needs `blog.write` (members, leaders, alumni and admins). Guests, consent-pending accounts
  (who get a friendly "waiting for a parent" message) and banned accounts can't write. Services reload
  the account from the database, so a stale session can't get around a ban or a consent change.
  Publishing is also blocked if the writer has lost `blog.write`.
- Reviewing needs `blog.publish`. **Student leaders can't review, publish, unpublish, edit or moderate
  their own posts.** The advisor (admin) can publish their own.
- Drafts are private to their writer. Reviewers see a post only after it's submitted. Public queries
  return only posts that are `published` **and** have moderation status `published`, and they select the
  display name only, never the username or email.
- The editor shows a writing notice (first names only, and no addresses, phone numbers, emails, photos
  or schedules) next to the field. Every public post has the shared `ReportButton`.

## Moderation

Saving runs the shared `screenText`. Flags (inappropriate language, email, phone number, street address,
social handle) are stored and shown to reviewers, and a flagged post can't be published until the
reviewer ticks the confirmation. Submitting a flagged post, or one a moderator hid before, sets its
moderation status to `pending`.

`moderation.ts` exports the **`blog_post`** source. `getItem` returns the real author ID and
`/admin/blog/<id>`, and `setStatus` hides or restores a post (it doesn't touch the editorial status). This
is how **reports** work: Hide content in `/admin/reports` takes the post off the blog, and **Restore** on
the review page brings it back. `listPending`/`countPending` are **empty on purpose**: the generic queue's
Approve would publish without the full review, and its notification would send writers to `/admin`.
Blog review happens in `/admin/blog`.

## Actions, rewards and notifications

`actions.ts` exports `savePostAction` (form state; `intent` is `save` or `submit`), `withdrawPostAction`,
`deletePostAction`, `requestTakedownAction`, `publishPostAction`, `reviewPostAction`,
`unpublishPostAction`, `restorePostAction` and `staffEditPostAction` (form state). Each one validates with
zod, requires a user, checks the gate (`assertCanWrite` / `assertCanReview`), rate-limits per user
(save 60/10 min, submit 10/h, withdraw/delete 30/10 min, takedown 5/h, review decisions 60/10 min, staff
edit 30/10 min), maps `UserFacingError` to `ActionResult` and revalidates through `revalidateBlog`.
`deletePostAction` skips revalidation on purpose because the client navigates away. `mutations.ts` checks
authorization again inside transactions.

- The first publication awards `REWARDS.blog_published` (`once`, `refType: "blog_post"`) and the
  `published-author` badge, so republishing never pays out twice.
- Notifications: reviewers when a post is submitted or a takedown is asked for. Writers when their post
  is live, has changes requested, is declined, is unpublished or is edited by staff.
- Audit: `blog.published`, `blog.reviewed`, `blog.unpublished`, `blog.edited`,
  `blog.takedown_requested`. Moderation actions also get the shared queue's audit entry.

## Contracts for other modules

- `listPublishedPosts({ limit?, tag? })` → `PublicPostSummary[]` (home page "Latest from the blog",
  sitemap). This is a stable contract. `tags` are display labels, and `tag` accepts a topic id or label.
- `createBlogDraft({ authorId, title, body, tags?, source, sourceRef? }, { db? })` → `{ id, href }`:
  the Writing Lab's hand-off. It checks the writer's `blog.write` and the draft limit. The caller
  authorizes and rate-limits, and the writer still submits it in Blog Studio.
- `BlogHubWidget` (`components/hub-widget.tsx`, `HubWidgetProps`): "Your blog posts" for writers with work in
  progress, otherwise "Fresh from the blog". Renders nothing if neither applies.
- `countPostsAwaitingReview(viewer)`: the number of posts this viewer may review (0 without
  `blog.publish`, and own posts are excluded for leaders). Use it for nav or overview badges.
- `seo.ts`: `feedAlternates` (RSS `<link rel="alternate">` metadata) and `blogPostingJsonLd`.

## Seeds

`seed.ts` adds content **only in development** with demo accounts: one published welcome post by
`leader_demo` (`/blog/welcome-to-the-civic-voices-blog`) and a private draft for `member_demo`. It is
idempotent. Production has no seeded posts.

## Validation

- `npx vitest run src/modules/blog`: pure helpers (slugs, text, excerpts, topics, pagination,
  moderation mapping, RSS escaping, seed text passes the filter) and PGlite workflow tests (the full
  review cycle with notifications and a single reward, withdraw/decline/unique slugs, draft privacy and
  public filtering, consent/ban gates, leader self-review, delete/takedown rules, flag confirmation, staff
  edits, report hide/restore through the source, the Writing Lab draft and the hub summary).
- `npx eslint src/modules/blog "src/app/(site)/blog" "src/app/(app)/studio/blog" src/app/admin/blog`
- `npm run typecheck`

Dev-server note: Turbopack can keep an old module instance if a file is deleted and recreated. Edit files
in place.
