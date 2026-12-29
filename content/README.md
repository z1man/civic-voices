# Civic Voices content files

Static content for the Civic Voices platform: quizzes, speech tools, writing prompts, arcade games,
volunteer listings, meeting agendas and the resource library. Everything here is plain JSON or text, so editors can update it
without touching code.
(`content/courses/` is maintained separately and is not covered by this guide.)

## Ground rules for editors

- **Audience:** students in grades 6-11 (about ages 11-17). Keep wording friendly, inclusive and age-appropriate.
- **Original or public domain only.** Write new text yourself, or use attributed public-domain sources such as
  U.S. founding documents, official U.S. government works and texts published before 1929. Never paste song
  lyrics, book passages, modern speeches or proprietary quiz banks.
- **Non-partisan.** Explain how government works; do not take sides on candidates, parties or hot-button issues.
- **Fact-check civics and law** against primary sources (constitution.congress.gov, archives.gov, usa.gov,
  leg.wa.gov, sos.wa.gov, bellevuewa.gov, kingcounty.gov and similar official sites) and record the URL.
- **No personal information.** Do not add student names, emails or phone numbers.
- **Plain ASCII punctuation** (straight quotes `'` and `"`, `--` for dashes) so text is easy to type and compare.
- **Validate after every edit:** `node -e "JSON.parse(require('fs').readFileSync('<file>','utf8'))"`.

## Folder map

| File | Count | Purpose |
| --- | --- | --- |
| `meetings/<date>.md` | 18 agendas | What happens at each meeting of the term, minute by minute (members only) |
| `quizzes/<slug>.json` | 14 quizzes, 12 questions each | Practice quizzes |
| `speech/speech-types.json` | 10 presets | Speech timer presets (timing lights) |
| `speech/table-topics.json` | 150 prompts | Impromptu speaking prompts |
| `speech/evaluation-rubric.json` | 7 criteria | Peer feedback rubric with glow/grow/example starters |
| `writing/prompts.json` | 50 prompts | Prompts for the Writing Lab, in six kinds of writing |
| `arcade/civicle-words.json` | 180 words | Civicle (word-of-the-day) answers with definitions (on branch `content/m2-data` until M4) |
| `arcade/civicle-allowed.txt` | 3,129 words | Valid five-letter guesses (includes every answer; on branch `content/m2-data` until M4) |
| `arcade/typing-passages.json` | 24 passages | Typing practice texts (18 public domain, 6 original; on branch `content/m2-data` until M4) |
| `volunteer/opportunities.json` | 18 listings | Verified youth-friendly opportunities in Bellevue and the Eastside |
| `resources/library.json` | 102 resources, 11 collections | The starter library: 91 links and 11 pages written by the club |
| `resources/pages/<name>.md` | 11 pages | The text of the club's own guides and templates |

## Meeting agendas (`meetings/*.md`)

One file per meeting, named after its date. Titles, summaries and units are in `src/config/term-plan.ts`; they are public, the
agendas are only for members.

- Start with the goal, then a numbered list with the minutes in parentheses: `(10 min)`. They have to add up to 60; a test checks it.
- Link to courses, quizzes and library collections with a path. The same test finds links that lead nowhere.
- Never write who is coming before a guest has confirmed, and always say what happens when nobody can come. The files are public
  on GitHub, so no names of students and no room.
- The seed copies an agenda into its meeting until somebody edits that meeting on the site. After that, the site is right.

## Quizzes (`quizzes/*.json`)

Slugs: `us-government-basics`, `bill-of-rights`, `washington-state-civics`, `local-government-bellevue`,
`grammar-and-punctuation`, `persuasive-techniques`, `public-speaking-skills`, `media-literacy`,
`technical-writing-clarity`, `community-and-service`, `debate-and-logic`, `interviewing-and-connecting`,
`negotiation-and-diplomacy`, `ai-and-society`. The file name must match `slug`.

```json
{
  "slug": "bill-of-rights",
  "title": "The Bill of Rights",
  "description": "One sentence shown on the quiz card.",
  "category": "civics | writing | speaking | media | community",
  "difficulty": "easy | medium | hard",
  "emoji": "classical-building | scroll | globe | memo | speech-balloon | microphone | newspaper | keyboard | handshake | light-bulb | books | ballot-box",
  "questions": [
    {
      "id": "q1",
      "type": "single | multi | truefalse | short",
      "prompt": "Question text",
      "choices": [{ "id": "a", "text": "..." }],
      "answer": "a",
      "acceptable": ["only for short answers"],
      "explanation": "One or two sentences shown after answering.",
      "source": "https://... (required for factual civics/law questions)"
    }
  ]
}
```

- `single`: `answer` is one choice id. `multi`: `answer` is an array of choice ids (all must be selected).
- `truefalse`: omit `choices`; `answer` is `true` or `false`.
- `short`: omit `choices`; `answer` is the canonical text and `acceptable` lists other accepted spellings.
  Compare answers case-insensitively and trim spaces.
- Number question ids `q1`, `q2`, ... in order. Keep 10-12 questions, mostly `single`, with a few of each other type.
- Every question in a `civics` quiz has a `source`. Local facts (council size, meeting rules, program details) can
  change, so re-check those pages at least once a year.

## Speech tools (`speech/`)

**`speech-types.json`** - timer presets:
`[{ "id", "name", "description", "greenSec", "yellowSec", "redSec", "graceSec" }]`.
Timing lights follow common speech-club conventions: green = minimum time reached, yellow = approaching the
maximum, red = maximum reached. `graceSec` (30) is the allowance before or after the window. The `custom` entry
holds starting defaults for a user-defined timer; keep `greenSec < yellowSec < redSec`.

**`table-topics.json`** - `[{ "id": "tt-001", "category", "level", "prompt" }]`
- `category`: `fun | school | community | imagine | opinion | reflection | civic`
- `level`: `warmup | standard | challenge`
- Avoid sensitive personal topics (family finances, trauma, religion, health details), partisan politics and
  anything that asks for personal information. Add new prompts with the next free id.

**`evaluation-rubric.json`** - `{ "criteria": [...], "prompts": { "glow", "grow", "example" } }`. Each criterion has
`id`, `label`, `description` and four `levels` (`score` 1-4 with `label` and `description`). Keep every level
kind and growth-focused: describe what the speaker did and what to try next.

## Writing prompts (`writing/`)

**`prompts.json`** - `[{ "id": "wp-001", "title", "genre", "prompt", "wordTarget", "tips": ["...", "..."] }]`
- `genre`: `persuasive | narrative | informative | technical | reflective | speech`. On the site, `narrative` is called
  "Story" and `technical` "How-to".
- `prompt`: say what to write and for whom, in 20-1,000 characters. `title`: 3-120 characters. `wordTarget`: a whole
  number from 50 to 3,000 (the writer can change it). `tips`: two to four practical ones, up to 300 characters each.
- **Write every prompt yourself** and make it work for grades 6-11. Never copy one from a textbook, a test or another
  site. Avoid topics that ask for private or painful things (family money, trauma, religion, health), and leave room for
  a made-up answer. Persuasive prompts stay on non-partisan local topics (parks, libraries, transit, school life).
- To add one, put it at the end of the list with the next free id. An `id` never changes and is never used again,
  because drafts point to it.
- Changes reach the site with the next release. A reworded prompt is updated everywhere. A removed one can't be picked
  any more, but drafts that use it keep it.
- The prompt of the week goes through the whole list before it repeats. Adding or removing a prompt also changes this
  week's.
- After an edit, run `npx vitest run src/modules/writing`: the file is checked when it loads.

## Arcade (`arcade/`)

**`civicle-words.json`** - `[{ "word": "VOTER", "definition", "example" }]`
- Exactly five uppercase letters A-Z, a real English word, no proper nouns, nothing offensive or partisan.
- Prefer base forms (avoid plurals and past tenses) so daily answers feel fair.
- Every answer must also appear in `civicle-allowed.txt`.

**`civicle-allowed.txt`** - accepted guesses, one word per line: exactly five uppercase letters, sorted
alphabetically, no duplicates, LF line endings. It includes all answers plus common words and their simple
plural and past-tense forms. When adding answers, add them here too.

**`typing-passages.json`** -
`[{ "id": "tp-01", "title", "author", "year", "text", "license": "public-domain | original" }]`
- 25-70 words per passage, single paragraph, ASCII only. Historic texts keep their original wording and
  spelling (for example "defence", "favourable"); `--` stands in for a dash and `...` marks a cut-off excerpt.
- Original passages use `"author": "Civic Voices"`. Do not add Martin Luther King Jr. speeches or any modern
  copyrighted text.
- Public-domain passages were checked against: archives.gov transcripts (Preamble, Declaration of Independence,
  First, 19th and 26th Amendments, JFK inaugural address); Abraham Lincoln Online (Gettysburg Address, Bliss
  copy; Second Inaugural); govinfo.gov (Washington's Farewell Address and FDR's first inaugural, as printed in
  Senate documents); Library of Congress (Jefferson to Richard Price, 1789); Frederick Douglass Papers Project
  ("A Plea for Freedom of Speech in Boston," 1860); Fordham Internet History Sourcebook (Susan B. Anthony, 1873);
  Massachusetts Historical Society (Abigail Adams, 1776); National Park Service (Emma Lazarus, "The New
  Colossus"); leg.wa.gov (Washington State Constitution, Article I, Sections 1, 4 and 5).

## Volunteer opportunities (`volunteer/opportunities.json`)

```json
{
  "id": "kebab-case-id",
  "org": "Organization name",
  "title": "Role or program",
  "description": "Original 1-3 sentence summary",
  "category": "environment | community | education | civic | arts | health",
  "ageRequirement": "As stated by the organization, or \"Check with organization\"",
  "minAge": 14,
  "maxAge": 17,
  "withAdultUnder": 14,
  "location": "Where it happens",
  "url": "Official page used for verification",
  "verifiedAt": "YYYY-MM",
  "notes": "Permissions, deadlines, background checks or anything uncertain"
}
```

- `minAge` / `maxAge` / `withAdultUnder` power the "Your age" filter on `/volunteer` and are optional:
  `minAge: null` (or omitted) means no age is posted ("Ages not posted — check first"), `minAge: 0` means no minimum,
  `maxAge` is the oldest eligible age, and `withAdultUnder` is the age below which a parent or guardian must come
  along. Keep `ageRequirement` as the organization's own wording.

- Only list opportunities you confirmed on the organization's own website. Never guess ages, dates or tasks;
  write `Check with organization` and explain in `notes` instead.
- Re-verify every listing at least each semester and update `verifiedAt`. Application windows (Youth Link Board,
  KidsQuest teens, Seattle Humane, Overlake, Page Program) change every year.
- Do not copy contact emails or phone numbers into the file; link to the official page instead.
- Keep the list to 10-18 entries.

## Resource library (`resources/`)

**`library.json`** - `{ "resources": [...], "collections": [...] }`. One resource:

```json
{
  "key": "kebab-case-key",
  "kind": "article | video | tool | template | guide | website",
  "topic": "writing | speaking | civics | media | service | study",
  "title": "Short and recognizable",
  "description": "Original 1-2 sentence summary: what it is and why it helps",
  "audience": "Who it's for",
  "url": "https://the-exact-page",
  "verifiedAt": "YYYY-MM",
  "featured": true
}
```

- **Open every URL before you add it.** It must load, be free, need no account for the main content, carry few ads, be
  non-partisan and suit ages 11-17. Link to the exact page, not the home page, and set `verifiedAt` to this month.
  Links are due for another check after six months.
- `key` never changes. `featured` (optional) makes it a staff pick when it is first added.
- To add a guide or template of our own, write `pages/<name>.md` and use `"file": "<name>.md"` instead of `url` and
  `verifiedAt`. Start with a short introduction (the site adds the title) and use `#` for each section. Tables and
  `- [ ]` checklists work; an empty table cell becomes a box to write in, and every column needs a heading.
- A collection is `{ "slug", "title", "description", "emoji", "tone", "items": ["key", ...] }`: 3 to 24 keys in reading
  order. `slug` never changes. The emoji and tones to choose from are in `src/modules/resources/constants.ts`.
- Removing an entry archives it on the site. Whatever staff edited on the site is not overwritten.
- After an edit, run `npx vitest run src/modules/resources`. More details: `resources/README.md`.
