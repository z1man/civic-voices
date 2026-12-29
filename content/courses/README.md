# Civic Voices courses: a guide for club leaders

This folder holds the course content for the Civic Voices learning platform. Each course lives in its own folder: a `course.json` file describes the course, its lessons, and its quiz questions, and each lesson's text is a separate Markdown file. You can write and edit everything here without touching any code. Depending on how the site is deployed, changes may appear right away or after the next site update, so check with the site maintainer if you don't see them.

```
content/courses/
  README.md                  <- this guide
  public-speaking-101/
    course.json              <- course details, lesson list, and quiz questions
    01-calm-the-nerves.md    <- lesson text (one file per lesson)
    02-build-your-talk.md
    ...
```

## Current courses

| Folder | Course | Subject (`pillar`) |
| --- | --- | --- |
| `public-speaking-101` | Public Speaking 101 | speak |
| `persuasive-writing` | Persuasive Writing | write |
| `clear-technical-writing` | Clear Technical Writing | write |
| `how-local-government-works` | How Local Government Works (Bellevue & Washington) | engage |
| `media-literacy` | Media Literacy: Thinking Clearly About Information | engage |
| `community-engagement` | Community Engagement & Service | engage |
| `debate-and-critical-thinking` | Debate and Critical Thinking | speak |
| `interviewing-and-connecting` | Interviewing and Connecting with Professionals | speak |
| `negotiation-and-diplomacy` | Negotiation and Diplomacy | engage |
| `ai-and-society` | AI and Society | engage |

The first six are on the public website. The last four, added in December 2026, are for members until the advisor turns on **Show on the public website** in `/admin/courses`.

## course.json

```json
{
  "slug": "public-speaking-101",
  "title": "Public Speaking 101",
  "summary": "One or two sentences for course cards.",
  "description": "Two to four sentences for the course page.",
  "level": "beginner",
  "emoji": "microphone",
  "tone": "coral",
  "pillar": "speak",
  "lessons": [
    {
      "slug": "calm-the-nerves",
      "title": "Calm the Nerves",
      "summary": "One sentence.",
      "minutes": 10,
      "file": "01-calm-the-nerves.md",
      "checks": [
        {
          "id": "q1",
          "prompt": "The question?",
          "choices": ["Choice A", "Choice B", "Choice C"],
          "answerIndex": 1,
          "explanation": "One sentence saying why the answer is right."
        }
      ]
    }
  ],
  "sources": [{ "title": "Name of the page", "url": "https://..." }]
}
```

Field rules:

- **slug**: lowercase words joined by hyphens. The course slug must match the folder name.
- **level**: `beginner` or `intermediate`.
- **emoji**: one of `microphone`, `memo`, `keyboard`, `classical-building`, `newspaper`, `handshake`, `light-bulb`, `megaphone`, `books`, `writing-hand`, `globe`, `compass`.
- **tone**: one of `teal`, `coral`, `sun`, `leaf`, `sky`, `grape`, `berry`, `ink`.
- **pillar**: `write`, `speak`, or `engage`.
- **lessons**: 4 or 5 lessons, in the order students should take them. `minutes` is the estimated time to read the lesson and do its activity.
- **checks**: 3 multiple-choice questions per lesson, with 3 or 4 choices each and exactly one correct answer. `answerIndex` counts from zero (0 is the first choice). Mix up the position of the correct answer across questions.
- **sources**: required for any course that states facts about laws, governments, history, or research. Leave it out only for pure skills courses with no factual claims.

## Lesson files

Name lesson files `NN-lesson-slug.md` (for example, `03-voice-and-body-language.md`), and match the `file` field in `course.json`. Each lesson should:

- **Start directly with a hook paragraph.** Don't add a `#` title; the page shows the lesson title for you.
- Have **2 to 4 short sections** with `##` headings and concrete examples.
- End with a **`## Try it`** section (an activity students can do in 5 to 10 minutes, often at a club meeting) and a **`## Key takeaways`** list of one or two sentences.
- Run **350 to 650 words**, at about a grade 7 to 9 reading level.
- Use **plain Markdown only**: headings, lists, bold and italic, blockquotes, and simple tables. No raw HTML, images, embeds, or code blocks.

## Content standards

- **Original writing only.** Never copy text from websites or books. Short, attributed quotes from public-domain historical speeches are fine.
- **Accurate.** Check every local fact (names of offices, numbers, rules, ages, dates) against an official source, such as bellevuewa.gov, kingcounty.gov, leg.wa.gov, or sos.wa.gov, and add that page to `sources`. If you can't verify a detail, leave it out or describe it generally. Mark invented examples clearly as made up.
- **Nonpartisan.** Use everyday civic topics (parks, libraries, transit, school life) and present more than one fair perspective. Don't endorse candidates, parties, or ballot measures.
- **Safe.** Activities should involve a trusted adult when students go anywhere or contact anyone. Never ask students to share personal information, meet strangers, or post photos of other people.
- **Inclusive and encouraging.** Write for students in grades 6 to 11 from many backgrounds, including multilingual students and students with different needs.

## Adding or editing a course

1. Create a folder named after the new course slug (or open an existing course folder).
2. Write or edit the lesson `.md` files.
3. Add or update the matching entries in `course.json`, including three checks per lesson.
4. Fact-check, and list your sources.
5. Run the validation check below from the project root.
6. Ask another leader to read the lesson and try its activity before you publish.

Try not to rename slugs or lesson files after a course is live, since the platform may use them to keep track of student progress. Rules and programs change, so re-check the facts in the local government course at the start of each school year. Those facts were last checked in December 2026.

## Validation check

Run this from the project root (the folder that contains `content`). It confirms that each `course.json` parses, that every lesson file exists, and that every `answerIndex` points to a real choice:

```
node -e "const fs=require('fs'),p=require('path');const root=p.join('content','courses');for(const d of fs.readdirSync(root)){const dir=p.join(root,d);if(!fs.statSync(dir).isDirectory())continue;const c=JSON.parse(fs.readFileSync(p.join(dir,'course.json'),'utf8'));let ok=c.slug===d;if(!ok)console.log('SLUG MISMATCH '+d);for(const l of c.lessons){if(!fs.existsSync(p.join(dir,l.file))){ok=false;console.log('MISSING FILE '+d+'/'+l.file)}for(const q of l.checks){if(!(q.answerIndex>=0&&q.answerIndex<q.choices.length)){ok=false;console.log('BAD ANSWER '+d+'/'+l.slug+'/'+q.id)}}}console.log((ok?'OK   ':'FAIL ')+d+' ('+c.lessons.length+' lessons)')}"
```
