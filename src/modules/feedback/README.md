# Feedback module

Members tell the club team what is broken, confusing, or missing; the advisor and the **AI dev assistant** reply;
shipped changes are posted as "You said, we did" updates. Shipped as milestone M2.5 (owner decisions 2026-12-06).

## Routes

| Route | Who | What |
| --- | --- | --- |
| Topbar **Feedback** button (dialog) | `feedback.submit` | Kind (bug / idea / content / other), message, optional summary, page + device details (attached by default; the member can untick them) |
| `/feedback` | signed-in | "My feedback" list + how it works |
| `/feedback/new?from=/path&kind=idea` | `feedback.submit` | Full-page form |
| `/feedback/[number]` | the author only | Conversation, status progress, what was shared, "It shipped!" links, follow-up box |
| `/feedback/updates` | signed-in | Published updates (blog-style), with a private "Including yours" thank-you |
| `/admin/feedback` | `feedback.manage` (admin) | Blog-style inbox: stats, status/kind filters, cards with author, page, flags, "AI replied" |
| `/admin/feedback/[number]` | admin | Thread with internal notes and hidden replies, reply/note composer, status + note, context, delete |
| `/admin/feedback/updates[/new\|/[id]]` | admin | Draft, edit, publish/unpublish, delete updates; link feedback items |
| `/api/agent/feedback`, `/api/agent/feedback/[number]`, `…/replies`, `/api/agent/updates` | AI agent token | See "Agent API" |

## Tables

- `feedback_items` — private items with a short identity `number` (#12), kind, status
  (`new → acknowledged ("Seen") → planned → in_progress → done | declined ("Closed")`), sanitized `page_path` (no
  query string), `context` (viewport, theme, reduced motion, user agent — only when the member leaves them attached — and the app
  version), word/PII filter `flags`, and `member_activity_at` / `team_reply_at` / `last_activity_at` for "needs reply".
- `feedback_replies` — `author_kind` member / staff / agent (agent rows have no author), `internal` notes (team only),
  optional `status_to` (status events render inline), `hidden_at` (admins can hide any reply from the member).
- `feedback_updates` + `feedback_update_items` — posts (draft/published, staff- or agent-authored) and the items
  that inspired them; `notified_at` makes "it shipped" notifications one-time.

## Rules

- **Private.** Only the author, admins and the agent API can read an item. Not a DM: every admin sees every thread,
  members never see each other's feedback, and all team actions are audited (`feedback.*`).
- **No uploads**: context is collected as text. The page path never includes a query string or fragment, repeated
  slashes are collapsed (no `//other.site` links), and member-named segments are replaced (`/u/alice` →
  `/u/[username]`, see `redactPagePath` in `service.ts` — add new member-named routes there).
- First public team reply on a "new" item marks it "Seen". Internal notes never notify or change status.
- Consent-pending under-13 members can't send feedback (same gate as posting); guests (parents) can.
- Rate limits: 6 new items/hour, 20 follow-ups/hour per member; agent API 600 calls/10 min and 10 failed tokens/15 min per IP.
- AI replies publish immediately (owner decision) and are labeled "AI dev assistant"; admins can hide them. AI
  updates are always drafts until an admin publishes.
- The agent never receives usernames or display names: authors appear as `role-xxxxxx` (HMAC of the user id).

## Agent API (`src/modules/feedback/agent.ts`)

Bearer token; the server stores only `AGENT_API_TOKEN_SHA256` (no hash → every route answers 404).

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/api/agent/feedback?status=open\|new\|needs-reply\|done\|closed\|all&kind=&since=&limit=` | — | newest activity first |
| GET | `/api/agent/feedback/12` | — | item + whole thread (internal + hidden flagged) + linked updates |
| POST | `/api/agent/feedback/12/replies` | `{ body, internal?, status? }` | 201; notifies the author unless internal |
| PATCH | `/api/agent/feedback/12` | `{ status, note? }` | status event with optional visible note |
| GET/POST | `/api/agent/updates` | `{ title, body, kind, items? }` | POST always creates a draft |

CLI wrapper: `npm run feedback -- --help` (`scripts/feedback.mjs`). See AGENTS.md → "Member feedback loop".

## Tests

`npx vitest run src/modules/feedback` (privacy, needs-reply tracking, permissions, updates/notifications, agent
routes) and `e2e/feedback.spec.ts` (member → advisor → AI → update → cleanup, with screenshots).
