# Writing Lab

A private desk for writing: start from a prompt or a blank page, draft with autosave and a word goal, keep versions, ask
other members for kind and specific feedback, finish, and send a copy to Blog Studio. There are no scores, no public
progress and no leaderboards.

The path of a piece is `drafting → sharing → finished` (and back). Blog Studio is a copy, not a stage.

## Routes

| Route | What it is |
| --- | --- |
| `/writing` | My desk: own drafts (`?view=active\|finished\|all`), feedback received, prompt of the week, drafts looking for readers. |
| `/writing/prompts` | 50 prompts in six kinds of writing, with `?genre=` and `?q=`. |
| `/writing/new` | Start a piece, from a prompt (`?prompt=wp-001`) or blank. |
| `/writing/[draftId]` | The editor, or the finished view. `?panel=prompt\|feedback\|versions` opens a panel. Own pieces only. |
| `/writing/[draftId]/text` | Route handler: `GET` the working text (or `?version=n`), `PUT` autosaves. Own pieces only. |
| `/writing/review` | Drafts members shared, and the feedback the viewer gave. |
| `/writing/review/[draftId]` | Reader view with the feedback form. The writer sees "what readers see"; moderators also get inline decisions (`?version=n` for a reported older version). |

Every page has a loading state. Pieces that don't exist and pieces that aren't yours give the same "not available" page.
There is no staff page on purpose: staff can't list or open private drafts. Moderation happens in `/admin/moderation`.

## Tables

| Table | Notes |
| --- | --- |
| `writing_prompts` | From `content/writing/prompts.json`; stable ids `wp-001`…; `active = false` once a prompt leaves the file. |
| `writing_drafts` | The author's working text. `revision` goes up with every change; `saved_by` is the last autosave (`<editor>:<number>`, null after a restore); `shared_version`, `share_status` (kept after a take-back unless it was approved), `flags`, `shared_at`; `rewarded_at`; `finished_at`; `blog_post_id`. |
| `writing_versions` | Frozen copies (title, genre, body), unique per draft + number. `note` is private to the author; `focus` is the question to readers. |
| `writing_reviews` | One per version and reviewer: `glow`, `grow`, `question`, status and flags; `first_published_at` (reward once), `seen_at`. A row without words is deleted feedback that was never approved (see below). |

## Who can see what

| | Author | Members | Guests | Moderators |
| --- | --- | --- | --- | --- |
| Working text, versions, notes | yes | no | no | no |
| Shared version, approved | yes | yes, until it is taken back | no | yes |
| Shared version, waiting / hidden / not approved | yes | no | no | yes |
| Shared version after "Take it back" | yes | no | no | only while a report about it is open |
| Feedback, approved | yes | only what they wrote | no | yes |
| Feedback, waiting / hidden / not approved | no | only what they wrote | no | yes |

- Readers get the frozen `writing_versions` row and nothing from `writing_drafts` except the sharing state. Titles in lists,
  search, the queue and "Feedback on …" are version titles too.
- `openToReaders()` in `queries.ts` is the one condition for lists, search and the hub: stage `sharing`, approved, and the
  writer may post (not paused, parent permission in place).
- Writing privately needs `learn.use`, so guests and members waiting for parent permission can write. Sharing and
  giving feedback need `content.post`; the UI says why it isn't available. Reading shared drafts needs `rewards.earn`: every
  member role, not guests, because this is unfinished work by minors.
- Services reload the account inside the transaction (`access.ts`), so a stale session can't get around a pause.
- Student leaders can't decide about their own piece, nor about feedback on it, and the queue doesn't show them that
  feedback (`subjectId` in `moderation.ts`). Another leader or the advisor handles it.

## Autosave: how text stays safe

`autosave.ts` holds the logic without React or the network; `components/use-draft-autosave.ts` connects it to the browser.

- Saves 1.2 s after the last key (at the latest every 10 s), when a field loses focus, on Ctrl/Cmd+S, when the tab goes to
  the background, when the page closes and when you follow a link. One request at a time, and one that isn't answered
  within 20 s counts as failed.
- **Closing during a save:** the browser drops ordinary requests together with the page, and the one on its way may have
  older words. So the text on screen goes out at once in a second request that outlives the page (`keepalive`).
- **Saves are numbered** per editor. The server drops a save that arrives after a newer one from the same editor, and the
  editor ignores late answers, so older words never come back.
- **A route handler, not a Server Action:** the request must be able to outlive the page (`keepalive`), must not re-render
  or redirect the page someone is typing in, and needs distinct answers (401, 404, 409, 423, 429).
- Every save names the revision it is based on. A stale one gets `409` with the newer text. Saving pauses, the writer sees
  the differences and picks one text; **the other one becomes a version**. `saved_by` lets a tab repeat a save whose answer
  got lost without a false alarm. After a reload the new page names the last save of the lost one (`continues`) and goes
  on from it the same way. Only the server decides what is a conflict.
- Failures retry after 2, 5, 10, 20, then 30 s. The status stays "Couldn't save, retrying…" until a save works. Leaving asks
  first, for links inside the app too.
- Unsaved text is also kept in `sessionStorage` (this tab only, removed once saved, gone when the tab closes), so a crash or
  reload brings it back. Nothing private stays on a shared computer.
- The writing area is `inert` until React has taken over (`src/hooks/use-ready.ts`). Otherwise the first words typed on a slow phone
  would be thrown away.
- Autosave doesn't revalidate pages. The hook keeps one autosave per draft for as long as the tab lives, so "Back" shows the
  newest text, and leaving and coming back never starts a second count of saves. `RefreshAfterAutosave` refreshes lists that
  were rendered before the last save.

## Versions

A version is the title, the text and the kind of writing; going back brings all three back, and the word goal stays. Saved by
hand, before a restore, when a conflict is settled, when sharing and when finishing. An unchanged piece reuses the newest
version. The latest 20 stay; the newest, the shared one, one with an open report and the one being restored are never
dropped. `diff.ts` compares by paragraph, then by word, and always rebuilds both texts (tested).

## Sharing, feedback and moderation

- **Ask for feedback** needs a title and 30 words, and freezes the text. Flagged text (`screenContent`) is shown to the
  writer first ("Share it anyway"); it then always waits for a moderator.
- Later edits stay private. "Share my latest text" shows up once title, text or kind differ from what readers see, and
  replaces it.
- **Only a moderator brings back what isn't published.** Once a piece waits, was hidden or was turned down, every next share
  waits, whatever the settings say (`statusAfterEdit`). Taking it back, editing it twice or finishing and reopening it
  doesn't change that. The same goes for a piece with a report nobody dismissed.
- Feedback follows the same rule, for edits and for the reviewer's feedback on the next version. Deleting feedback that isn't
  approved leaves an empty hidden row, so sending it again waits, too. `reviewHasWords` keeps that row out of every list.
- Writers and reviewers can always delete their own words, reported or not. A report keeps its own copy of what was reported
  until it is closed (`fileReport` in `src/lib/moderation/queue.ts`), so nobody learns from a refused deletion that someone
  reported them.
- Feedback is a glow, a grow and one question, about the version on the page. If the writer shared a newer one meanwhile,
  that version appears and the reader's notes stay in the form (`MyReview` must not get a `key` that changes with it).
- Moderation types (`moderation.ts`): **`writing_share`**, whose item id is the **version id**, and **`writing_review`**. Both give the
  queue `fullText` and a `version` fingerprint (`fingerprint.ts`), so nobody approves words they haven't read. The
  fingerprint includes the question to readers, because sharing the same text with another question reuses the version. The
  inline buttons on the reader page pass it as well, and `setStatus` compares it once more under the row lock.
- `approvedNotice` tells the author what approval means here: "Your draft is with readers", "Your feedback was delivered".

## Rewards, notifications, audit

- `writing_submitted` and the badge `first-draft`: once per piece, at its first approved share.
- `peer_review`: once per piece and version, at the first approval. `feedback-giver`: five different pieces or speeches.
- Notification type `writing_feedback` to the writer, once per approved review. It never quotes the feedback.
- Audit: `writing.shared`, `writing.taken_back`, `writing.sent_to_blog`, `writing.draft_deleted` (only if members could ever read
  the piece), `writing.review_sent`, `writing.review_edited`, `writing.review_deleted`. Ids and numbers only, never text. Decisions
  are audited by the shared queue.

## For other modules

- `moderationSources`, `searchSources` (own pieces, other members' shared pieces, prompts), `seed`.
- `WritingHubWidget({ user, now })` in `components/hub-widget.tsx`: null when there is nothing to do.
- `countDraftsReviewed(userId, db)` in `mutations.ts`: speech counts it too, for the `feedback-giver` badge.
- Uses `createBlogDraft()` from the blog module (`source: "writing_lab"`). One copy at a time; deleting the blog draft makes
  it possible to send again.

## Limits

100 drafts per member, 5 of them with readers at once; title 3–120 characters; text 20,000 (same as the blog); word goal
50–3,000; question to readers 300; each part of a review 10–1,000. Writes are rate-limited per person (`actions.ts`; autosave
400 per 10 minutes).

## Content and seed

`content/writing/prompts.json` is checked when it loads (`content.ts`). `seed.ts` upserts the prompts in every environment and
switches off removed ones. In development it also adds three demo pieces with fixed ids and one review; running it again
changes nothing. The prompt of the week walks through all prompts before repeating, one per club week.

## Tests

`npx vitest run src/modules/writing`

- `autosave.test.ts`: pauses, retries, lost connections, closing during a save, recovery after a reload, two tabs.
- `drafts.test.ts`: privacy, stale and late saves, conflicts, versions, finishing, blog copy, deleting, seed.
- `sharing.test.ts`: frozen text, approval, what stays unpublished, reports, take-back, feedback rules, rewards once.
- `service.test.ts`: diff, weekly prompt, pruning, goals, text cleaning.
- `components.test.tsx`: rewritten feedback survives a newer version, read markers, when "Share my latest text" shows.
