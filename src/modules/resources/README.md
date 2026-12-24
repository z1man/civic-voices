# Resources: the club library

Links, guides and templates that help members write, speak and understand how things work. The club ships a starter
library, staff curate it, and every member can share something. Nothing a member shares is visible before a person
approves it.

## Pages

| Route | Who | What |
| --- | --- | --- |
| `/resources` | members, guests | Search, topics, types, staff picks, sort, collections |
| `/resources/[id]` | members, guests | One resource. Links: what it is, who it's for, a clear way out. Written ones: a reading view with contents, **Copy to a document** and **Print or save as PDF** |
| `/resources/saved` | members, guests | Private bookmarks |
| `/resources/shared` | members | What you shared and where it stands |
| `/resources/new`, `/resources/[id]/edit` | `content.post` | Share a link, or write a guide or template |
| `/resources/collections/[slug]` | members, guests | A short reading list in order (drafts: staff only) |
| `/admin/resources`, `/new`, `/[id]` | `resources.manage` | Every status, club picks, staff picks, archive, link checks |
| `/admin/resources/collections`, `/new`, `/[id]` | `resources.manage` | Create, order, fill, publish |

Member submissions are approved in `/admin/moderation`, on the resource's own page, or from its staff page.

## Tables

- `resources_items`: a link (`url`) **or** a text written here (`body`), never both (DB check). `author_id` is the member who
  shared it (null for club picks); `created_by` is whoever put the current link or text there. `url_key` is unique.
- `resources_marks`: one row per member, resource and kind (`save`, `helpful`). Never shown to anyone else.
- `resources_collections`, `resources_collection_items`: ordered lists. The slug never changes.

## Rules

- **Always reviewed.** `shareResource` stores `pending` for everyone, whatever the pre-moderation setting says: a link can
  lead anywhere. Every edit by the author goes back to `pending` and takes the resource out of the library until then.
- **A second person decides.** A student leader never approves, archives or features something they shared, or a link they
  put there. The same goes for club picks: a leader's new pick, or a new link in an existing resource, waits for someone
  else. The advisor's changes apply right away (`publishesDirectly`). A leader who replaced the link on a member's resource
  doesn't see it in their own queue either (`subjectId`).
- **What counts as a new link.** `addsLink` reads the links of a guide from the Markdown pipeline the page renders with, so
  `//example.org`, `http:example.org`, escapes, entities and reference links count too. It compares addresses, not just
  hosts. Links within this site are fine.
- **You approve what you read.** `resourceVersion()` fingerprints everything the form can change. The queue and our own
  **Approve** and **Restore** buttons send it back. It is compared in `setContentStatus` and again on the locked row, so an
  edit saved at the same moment isn't published unread.
- **Nobody overwrites an edit they haven't seen.** The edit forms send back the version they were opened with. If someone else
  saved in between, the save is refused and the typed text stays in the form. When the page refreshes, a form nobody typed in
  shows the new text (reviewers read it there), and one with typed text says it is out of date.
- **One row per page.** `normalizeUrl` ignores `www.`, a trailing slash, `index.html`, tracking parameters, fragments and
  YouTube's address variants. Duplicates get a kind message with a link to the existing resource, if the viewer may open it.
  Link shorteners are refused because a reviewer can't see where they go.
- **Links.** `cleanUrl` only lets safe `https:` addresses through (`safeHttpsUrl`) and drops tracking parameters. External
  links open in a new tab with `rel="noopener noreferrer nofollow"` and show the host name.
- **Rewards.** The first approval of something a member shared earns `resource_shared` and the `resource-sharer` badge, once.
  Club picks earn nothing.
- **Counts stay exact.** `setMark` sets a state instead of toggling, locks the resource and recounts.
- **Saving** is open to guests and members waiting for consent. Sharing and **Helpful** need `content.post`; nobody marks
  their own resource.
- **Link checks.** `verified_at` is the month someone last opened the link. After six months it shows under "Links to check".
  The seed only moves it forward, so **Mark as checked** lasts, unless the file has a new address.

## Code map

| File | Job |
| --- | --- |
| `service.ts` | Pure helpers: links, URL filters, labels (client-safe) |
| `links.ts` | Where a guide leads, read from its rendered Markdown (server only) |
| `validation.ts` | Zod schemas for forms, actions and `library.json` |
| `access.ts` | Reloads the account, permissions, `canDecide`, `resourceVersion` |
| `mutations.ts` | Every write, with validation, authorization, locks and audit |
| `queries.ts` | Every read; member lists hold published resources only |
| `actions.ts` | Server Actions: sign-in, rate limits, revalidation, friendly errors |
| `moderation.ts`, `search.ts` | Sources for the shared queue, reports and site search |
| `content.ts`, `seed.ts` | The starter library (see `content/resources/README.md`) |

For other modules: `listResourceOptions({ q, limit })` (a picker of published resources), `getLibraryAttention(viewer)` (what is
waiting, for the admin overview), `ResourcesHubWidget` (hub rail).

## Seed

`content/resources` is upserted by key in every environment. Once someone on staff edits or decides about a resource, or
changes a collection, the seed leaves it alone. `featured`, `published` and the order of collections are set on first insert
only. Entries that leave the file are archived, not deleted. Development also gets one approved and one waiting resource from
`member_demo`.

## Tests

`npx vitest run src/modules/resources`: link rules, always-pending, visibility, duplicates (also in a race), first-approval
reward, own-content rules, stale approvals (also in a race), conflicting edits, exact counts under concurrency, collections,
the form's version, and a seed that keeps staff edits and link checks.

## Decisions

- Archived is the library's word for the shared `hidden` status.
- An unread edit can't go live, so authors are told before they edit that the resource leaves the library for a while.
- Leaders can fix words in an approved resource right away; changing where it leads needs a second person.
- Broken links and mistakes go to site feedback ("Tell us about a broken link"); **Report** is for member content.
- A new share is kept in this browser tab (`sessionStorage`) until it's sent, so a reload never loses a long guide.
