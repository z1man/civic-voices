# User guide (`/guide`)

The manual people read on the website: one chapter per kind of reader (visitors and families, students, student leaders,
the advisor), made of topics with short tasks, numbered steps and screenshots. It is public, so people can read it before
they have an account. `docs/ROLE_GUIDE.md` is the detailed reference for the team; this is the friendly version.

| Path | What |
| --- | --- |
| `content/<chapter>/<topic>.ts` | The texts (`GuideSection`, see `types.ts`) |
| `images/<chapter>-<topic>-<name>.webp` | The pictures, taken by the walks |
| `e2e/guide/<chapter>-<topic>.spec.ts` | One **walk** per task: a browser does what the steps say |
| `service.ts`, `match.ts`, `search.ts` | Lookups, searching inside the guide, results for the site search |
| `paths.ts` | Which topic explains the page someone is on (the link at the bottom of members' pages) |
| `src/app/(site)/guide/**` | Overview, chapter, topic, and a printable version of a chapter |

## The guide has to be right

People follow it word for word, so nothing in it may be from memory.

- **Every task with steps has a walk** that carries out exactly those steps on the real site and checks the result.
- `__tests__/content.test.ts` runs with the normal tests and fails when a bold label isn't on any screen anymore, when a
  walk is missing or skips a step, when a walk doesn't use the words of its steps, or when a link leads nowhere.
- Facts that aren't clicks (limits, who sees what) are checked in the source before they are written down.

When a screen changes: change the text, run the walk, look at the new picture.

```
npm run guide -- fresh                        # database civic_guide with the demo accounts and content
npm run build
DATABASE_URL=…/civic_guide BETTER_AUTH_URL=http://localhost:3100 npx next start -p 3100
npm run guide -- check                        # carry out everything
npm run guide -- pictures students-classes    # one topic, and save its pictures
```

On machines without Playwright's own browser set `PLAYWRIGHT_CHANNEL=chrome`.

## Writing

The readers are students in grades 6–11, parents, and one busy teacher. Many read on a phone.

1. A task is something the reader wants to do. Its title starts with a verb: "Join a class".
2. Two to six steps, one action each, in the order they happen. Start with where to go. Say "choose" for clicking and
   tapping, "type" for text fields, "open" for pages and cards.
3. **Bold is only for words on the screen, copied exactly**, including capitals. Nothing else is bold.
4. Short sentences and everyday words. No "simply", "just" or "easy", no jargon, no em dashes, no exclamation marks except in
   quoted labels.
5. `result`: what they see when it worked. `notes`: at most three or four things that save trouble, such as who can see it,
   limits, and what to do when it doesn't work.
6. Something that happens over weeks (a start-of-term list) is a `checklist`: short lines, each with a link to the task that
   explains it, for example `[Invite your leaders](/guide/advisor/people#invite)`.
7. What is true for a whole chapter or topic is said once, above the tasks: `before` (chapter) says where the steps start, for
   people who come from a search, and `under13` (topic) says what waits for a parent's permission.
8. Never mention demo names or demo content; readers don't have them. The advisor is `${CLUB.advisor.name}`.
9. Leave out what the screen already explains, and rare cases. `docs/ROLE_GUIDE.md` has them.
10. Is something hard to explain, or does it need a warning? Then change the site instead.
11. English only.

## Walks

```ts
import { expect, walk } from "./walk";

walk("join-class", async ({ as, step, shot, sql }) => {
  const page = await as("alumni_demo");            // signed in; as(null) is a visitor; { phone: true } a phone
  await page.goto("/hub");                         // only to get to the starting point
  await step(1, () => page.getByRole("link", { name: "Classes", exact: true }).click());
  …
  await shot(page, "join", { focus: page.locator("#main-content"), pad: 0, marks: { 3: title, 4: button } });
  await step(4, () => button.click());
  await expect(page.getByText("You're in!")).toBeVisible();
});
```

- Find things the way people do: by role and visible name. No test ids, no CSS classes.
- Do every step, also "read" steps: expect the thing to be there. Check the facts in the notes, too, when it's quick.
- A walk prepares what it needs with `sql` and can run twice in a row, alone or with the others.
- Pictures: at most one per task, where seeing helps. `marks` put the number of a step on the element it uses. Focus on what
  matters; crop the rest. A number can stand on any side: `marks: { 3: [title, "above"] }` (left, right, above, below,
  inside), so that it never covers a word. Phone pictures (`phone: true` in both places) are for things people do on a phone.
- `alt` says in one sentence what the picture shows.

## Readers

A walk proves that the steps work. It can't tell whether a person understands them, because whoever wrote the walk knows the
site. So after bigger changes, someone who doesn't know it (a person, or an agent without access to the source) does the tasks
with nothing but the text, exactly as it says, and writes down every place where they had to guess. In December 2026 five
readers, one per kind of person, found about 90 such places. Most of them were fixed in the site, not in the text.
