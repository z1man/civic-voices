# Library content (`content/resources`)

The starter library: links worth keeping, guides and templates written by the club, and eleven collections. The seed
loads it in every environment (`src/modules/resources/seed.ts`), so an edit here reaches the site with the next deploy.

| File | What it holds |
| --- | --- |
| `library.json` | 102 resources (91 links, 11 written by the club) and 11 collections |
| `pages/*.md` | The text of the club's own guides and templates |

## Resources

```json
{
  "key": "kebab-case-key",
  "kind": "article | video | tool | template | guide | website",
  "topic": "writing | speaking | civics | media | service | study",
  "title": "Short and recognizable",
  "description": "One or two sentences in our own words: what it is and why it helps",
  "audience": "Who it's for, and anything to know before opening it",
  "url": "https://the-page-itself",
  "verifiedAt": "YYYY-MM",
  "featured": true
}
```

- A club page has `"file": "name.md"` instead of `url` and `verifiedAt`, and is a `guide` or a `template`.
- `key` never changes: it is how the seed finds the row again. The order of the file is the order of a new library.
- `featured` marks a staff pick **when the resource is first added**. After that, staff control it in `/admin/resources`.
- Remove an entry to archive it. Members no longer see it, and it comes back if the entry returns.

**Before you add a link, open it.** It has to load, be free, work without a student account for the main content, carry
few ads, be nonpartisan, and suit ages 11 to 17 (check the examples on the page, not just its topic). Prefer the page that
answers a question over a home page. Never copy text from the page. Then set `verifiedAt` to this month.

## Pages

GitHub-flavored Markdown. The site shows the title, so start with a short introduction and use `#` for each section
(headings are moved down one level and become the "On this page" list).

- An empty table cell (`| |`) becomes a box to write in, on screen and on paper.
- Give every table column a heading, even above boxes to fill in (`| Your speech | My notes |`): screen readers need it, and a
  test checks it.
- `- [ ]` makes a checkbox. Checkboxes and tables print.
- Link inside the site with a path, such as `[Speech Studio timer](/speech/timer)`.
- Mark invented examples as invented, and give the month for facts that can change, such as meeting rules.

## Collections

`slug` (the address, never changes), `title`, `description`, `emoji`, `tone`, and `items`: the keys of 3 to 24 resources in
reading order.

## What staff change on the site stays

Once a leader or the advisor edits, archives or features a resource, or edits a collection or its list, the seed leaves
that part alone. Edits made in this file still reach everything nobody has touched.

## Checking links

Links are due for another look six months after `verifiedAt` (`/admin/resources`, "Links to check"). The later check wins:
**Mark as checked** on the site stays, and a newer month here reaches the site. Last full check:
December 2026. Pages that change every season: Bellevue council sign-up, Study Zone hours, Youth Link, the EPA award, debate formats, and
everything in the collection **Contests to enter**. Its descriptions name deadlines of the 2026-27 season, so go through all of them each
September. `national-civics-bee` answers some automated checks with 403 but opens in a browser.

Considered and left out in December 2026, so nobody repeats the work: `congress.gov`, `loc.gov` main site, `census.gov`
and `learninglab.si.edu` (block automated checks, so we couldn't verify them), The OpEd Project (examples for adults), Civic
Online Reasoning lessons (need an account; its videos don't), TED talks (ads), and Spot the Troll (real posts with offensive
content).
