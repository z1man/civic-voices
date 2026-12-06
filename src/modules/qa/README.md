# Q&A (`qa`)

Members-only questions and answers for M3: ask about writing, speaking, civics, volunteering, the club or the
site; classmates, student leaders and the advisor answer; helpful marks surface the best answers and the asker
accepts the one that solved it. Everything is moderated UGC (`screenContent` → status + flags, `visibilityWhere`,
`ReportButton`, shared moderation queue).

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/qa` | signed-in | Search (`?q=`, literal ILIKE on title + details, matches highlighted), filters `?filter=all\|unanswered\|answered\|mine` with live counts, topic chips `?tag=`, pagination `?page=` (12 per page), cards with answer tally, "Accepted answer", "Advisor" / "Advisor answered" marker, status badge for own/moderated items. Rail: how it works, live reward amounts, "Ask the advisor", safety note. |
| `/qa/ask` | `content.post` (others see a notice) | Title (10–150), optional Markdown details (≤ 5,000), 1–3 topics, "Ask the advisor" switch. `?tag=` preselects a topic. |
| `/qa/[questionId]` | signed-in (`canView`) | Question + answers (accepted → most helpful → oldest), Helpful toggle (`aria-pressed`, optimistic), Accept answer / Unaccept, Report, author Edit/Delete, moderator Approve / Hide / Restore, answer form (`#answer-form`). Removed questions keep their answers. |
| `/qa/[questionId]/edit` | the author | Same form, prefilled. |

Every route has a `loading.tsx` skeleton; `/qa/not-found.tsx` covers unknown, pending-for-others and hidden items.
No route contains a member's username.

## Tables (`schema.ts`)

| Table | Notes |
| --- | --- |
| `qa_questions` | author, title, body (md), `tags` text[] ⊂ `QA_TAGS` (check: ≤ 3), `ask_advisor`, status, flags, `accepted_answer_id` (FK → answers, `ON DELETE SET NULL`), `answer_count` (published answers), `last_activity_at`, `first_published_at`, `advisor_notified_at`, `edited_at`, `deleted_at` (removed by author), timestamps. |
| `qa_answers` | question (cascade), author (cascade), body, status, flags, `first_published_at`, `first_accepted_at`, `edited_at`, timestamps. |
| `qa_votes` | PK (answer, user) — "helpful" only, no downvotes. |

## Rules

- **Posting** (ask, answer, helpful, accept) needs `content.post`: guests, consent-pending and banned accounts can
  read but not post. Services reload the account inside the transaction, so a stale session can't bypass a new
  ban or consent change. Authors can always delete their own words.
- **Visibility**: lists and answers use `visibilityWhere`; single questions use `canView`. Pending/hidden/rejected
  items are visible to their author (with a `StatusBadge`) and to moderators only. Answers open only on published
  questions. `answer_count` and the Unanswered/Answered filters count published answers only.
- **Edits** re-screen changed text; hidden/rejected items go back to pending (never silently republished).
  Retagging or toggling "Ask the advisor" without changing the words keeps the current status.
- **Delete**: with no answers from others the question is deleted; otherwise it is *removed in place* (text,
  tags and flags wiped, `deleted_at` set) so classmates' answers survive. When the last answer of a removed question
  is deleted, the question row goes too. Deleting an accepted answer clears the acceptance (FK).
- **Accept**: the asker, or a moderator, can accept one *published* answer (replacing any previous) or unaccept.
  Nobody accepts their own answer on someone else's question. An accepted answer is only *shown* as accepted
  while it is published (a hidden one stops counting and comes back if restored). Staff accept/unaccept is audited.
- **Helpful**: set (not toggle) semantics, one mark per member and answer, never on your own answer, only on
  published answers of questions you can see.
- **Moderation**: sources `qa_question` ("Q&A questions") and `qa_answer` ("Q&A answers") return the real
  `authorId`; their `setStatus` re-checks the actor (student leaders never moderate their own posts) and runs the
  first-publication side effects. Inline Approve/Hide/Restore buttons call `setContentStatus()` (audit + author
  notice). `moderation-actions.ts` imports the queue lazily so the rest of Q&A never loads the app-wide registry.
- **Rate limits** (per user, 10 min): ask 5, answer 10, edit 20, delete 20, helpful 60, accept 30, moderate 60.
  Creates accept a client-generated UUID (form prop) so a retried submit can't duplicate a post.

## Rewards, badges, notifications

| Event | Effect (once) |
| --- | --- |
| Question first published (at creation or approval) | `qa_question` (refType `qa_question`), badge `first-question`, bumps activity |
| Answer first published | `qa_answer` (refType `qa_answer`) — **not** for answering your own question; notifies the asker (`qa_answer`) unless they are the actor; bumps the question |
| Answer first accepted | `qa_answer_accepted` (refType `qa_answer`) + badge `helpful-answer` — not for self-answers; notifies the answerer (`qa_accepted`) unless they accepted it themselves |
| "Ask the advisor" | notifies every admin once per question (`qa_advisor`, never the asker); pending text stays out of the notification |

`first_published_at` / `first_accepted_at` make these one-time even when a daily cap granted zero, and across
hide → restore, edit → re-approve and accept → unaccept → accept. Helpful marks earn nothing.

## Files

`constants.ts` (client-safe tags, filters, limits), `validation.ts` (zod), `service.ts` (pure: params, links,
excerpts, highlighting, answer order, `screenedStatus`), `access.ts` (account reload, moderator checks),
`queries.ts` (`listQuestions`, `getQuestion`, `getQuestionForEdit`, `listQuestionsToHelp`), `mutations.ts`
(services, all transactional), `actions.ts` / `moderation-actions.ts` (Server Actions), `moderation.ts`
(`moderationSources`), `seed.ts`, `components/*`.

## Exports for other modules

- **Hub widget** `components/hub-widget.tsx` → `QaHubWidget({ user }: HubWidgetProps)` (async Server Component):
  "Questions you could help with" — up to three published, unanswered questions from other members, linking to
  `#answer-form`. Returns `null` for accounts that can't answer or when nothing is waiting.
- `listQuestionsToHelp(viewer, limit)` (server-only) for any other "help needed" surface.

## Seed

All environments: re-counts `answer_count` where account deletions removed answers (`healAnswerCounts`).
Development only (idempotent, fixed ids): member_demo asks "How do I keep my voice steady when I'm nervous during
a speech?" and leader_demo's accepted answer. No production content.

## Tests

`npx vitest run src/modules/qa` — `qa.test.ts` (PGlite: visibility, permissions for guest / consent-pending /
banned / password-reset, stale-session reload, own-answer votes, author-only edits, leader self-moderation, queue
authors, accept/unaccept rules, one-time rewards and badges, idempotent retries, notifications, filters and
literal search, hub list, soft/hard delete, count healing, dev seed) and `service.test.ts` (pure helpers, zod).
The tests mock `@/modules/moderation-sources` with the Q&A sources only, so they don't depend on other modules.
