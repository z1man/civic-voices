# Admin console (`admin`)

The advisor's (Ms. Liu's) console and the student leaders' moderation desk. Everything here runs
inside the `AdminShell` from `src/app/admin/layout.tsx` (which requires `admin` or `leader`);
**every page and every action still re-checks `can()`** — the nav is cosmetic.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/admin` | admin, leader | Greeting, "Needs your attention" to-dos, next meeting (from `CLUB`), at-a-glance stats, quick actions, member search, members by role, recent audit activity. Leaders see the moderation side only. |
| `/admin/users` | admin | Members table (cards below `lg`): search, role/consent/status filters, sort, paging, quick views. Row menu: change role, parent consent, edit name & grade, reset password (temporary password shown once), pause/unpause, delete (type the username). One-tap "Confirm consent" for members waiting on a parent. |
| `/admin/invites` | admin | Create an invite (role, max uses, expiry, private note) → code + sign-up link shown once with copy buttons → print card. List (Active / All) with masked codes (eye to reveal), usage meter, expiry, copy link, print, revoke. |
| `/admin/invites/[id]/card` | admin | Printable invite card with a QR code (`/signup?code=…`), steps for students, club facts; 1 large card, 4 or 8 per letter page (dashed cut lines). Hides the console chrome when printing. |
| `/admin/moderation` | admin, leader | Unified pending queue across `MODERATION_SOURCES`, filter by content type; approve (one click), hide or don't approve (with an optional note). Designed empty states while no community module is connected. |
| `/admin/reports` | admin, leader | Open / resolved / dismissed reports with a preview of the reported content (via the source's `getItem`) or member; hide content & resolve, mark resolved, dismiss — each with a note. Reporter identity is shown to the advisor only. |
| `/admin/settings` | admin | Announcement banner (text, link, tone) with a live preview; switches for sign-ups, pre-moderation and leaderboards (optimistic, toasts, "changed by"). |
| `/admin/audit` | admin | Day-grouped, readable audit log; filter by action and by staff member, "activity about" a member (`?targetType=user&targetId=…`), cursor paging (`?before=`). |

Every route has a shaped `loading.tsx` skeleton; leaders opening an advisor-only page get a friendly
`NoAccess` state (no data is loaded).

## Files

| File | Purpose |
| --- | --- |
| `service.ts` | Pure, client-safe helpers: search-param parsing, labels, invite masking/links, `describeAuditEntry()` (readable sentences; invite codes always masked), countdowns. |
| `queries.ts` | Server-only reads, each re-checking `can()`: `getAdminOverview`, `getMemberSummary`, `countActiveInvites`, `getModerationSummary`, `getInviteById`, `getUserBasics`, `lookupUsers`, `listStaff`, `listAuditEntries`, `recentAuditEntries`, `getSettingChanges`, `getSiteOrigin`. |
| `actions.ts` | Server Actions: zod → session + `can()` → `rateLimit` → F1 service (audited) → `revalidatePath` → `ActionResult`. |
| `qr.ts` | Server-only QR matrix → run-length SVG path (rendered as native `<svg>`, no HTML injection). |
| `components/**` | UI (server by default; `"use client"` only for menus, dialogs, forms, filters). |

### Server Actions

`changeRoleAction`, `setConsentAction`, `resetPasswordAction` (returns the temporary password once),
`pauseAccountAction`, `unpauseAccountAction`, `deleteAccountAction` (server re-checks the typed username),
`updateProfileAction`, `createInviteAction` (form), `revokeInviteAction`, `moderateContentAction`,
`resolveReportAction`, `saveAnnouncementAction` (form), `clearAnnouncementAction`, `updateSwitchAction`.

They wrap the F1 services in `src/lib/auth/admin.ts`, `src/lib/moderation/queue.ts` and
`src/lib/settings.ts`, which write the audit entries and notifications.

## Decisions

- **Sensitive values.** Temporary passwords and invite codes are never logged and never put in a URL,
  except the invite's own `/signup?code=` link (copy button + QR). The temporary password lives only
  in the reset dialog's state and is dropped when it closes. Invite codes are masked in lists and in
  the audit log; the card page is addressed by invite **id**.
- **No tables, no seed.** The console only reads shared tables through F1 services and its own queries.
- **Moderation sources are pluggable.** The queue and reports render whatever
  `src/modules/moderation-sources.ts` registers; unknown or deleted content degrades gracefully.
- **Students moderating students.** Leaders can act on reports but don't see who filed them, and
  can't open member management.
- **Printing.** The admin shell has no print styles, so the card page ships a scoped `@media print`
  block that hides the sidebar/topbar. Cards use fixed ink-on-paper colors (same in dark mode) and
  print fine in black and white.

## Tests

`npx vitest run src/modules/admin` — `service.test.ts` (parsing, masking, audit sentences, countdowns)
and `queries.test.ts` (PGlite: summaries, invite status, leader vs advisor visibility, audit paging and
masking, setting changes, QR path ↔ matrix).
