# Civic Voices — Owner & Advisor Quick Guide

> Updated 2026-12-24, for milestone M6 (the learning platform). Update this file whenever features change.
> ⚠️ This repository is **public**, so this guide **never contains passwords**. It only says where they are stored and
> how to view them.
> The site's UI is in English. **Bold text** below is the exact label of a button, field or title on screen.
> For everyone who uses the site there is a **user guide with pictures on the website itself**: `<website>/guide`, with a
> chapter for families, students, student leaders and the advisor. Each chapter can be printed. The detailed reference for
> the team is the [Role Guide](ROLE_GUIDE.md).

Contents:
1. Site addresses and environment
2. The admin account and signing in
3. Roles and permissions
4. Getting started as the advisor: bringing students in
5. The Admin console, page by page (`/admin`)
6. The members area (what students use)
7. Common tasks
8. Safety and privacy rules
9. Not built yet
10. Operations quick reference

---

## 1. Site addresses and environment

| What | Address |
| --- | --- |
| Website (main address) | https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io |
| Short link (redirects to the main address) | https://civicvoices.azurewebsites.net — after a quiet period, the first visit can take about 10 seconds |
| Sign in | `<website>/login` |
| Members home | `<website>/hub` |
| Admin console | `<website>/admin` |
| User guide (for everyone, no sign-in) | `<website>/guide` |
| Health check | `<website>/api/health` (healthy when it shows `"status":"ok"` and `"db":"up"`) |
| Public feeds | Blog `/blog/feed.xml` · news `/news/feed.xml` · calendar subscription `/calendar.ics` |
| Code repository (public) | https://github.com/z1man/civic-voices |
| Azure portal (resource group) | https://portal.azure.com/#resource/subscriptions/efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e/resourceGroups/rg-civic-voices/overview |

Public pages (no sign-in needed): home `/`, `/courses` (course catalog with a free first lesson), `/events`, `/schedule` (the
term's meeting calendar), `/news`, `/blog`, `/about`, `/join`, `/faq`, `/guidelines` (community guidelines), `/privacy` (privacy
notice) and `/certificates` (check a course certificate).

Azure resources (subscription `efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e`, Visual Studio Enterprise; resource group
`rg-civic-voices`):

| Resource | Name | Purpose |
| --- | --- | --- |
| Container App | `ca-civic-voices` (Central US) | Runs the website. Every push to `main` deploys a new version (revision) automatically |
| PostgreSQL | `psql-civic-voices-centralus-pvf5jkqtocrkk` (database `civic_voices`) | All data; can be restored to any point in the last 7 days |
| Container Registry | `acrcivicpvf5jkqtocrkk` | Docker images |
| Log Analytics | `log-civic-voices` | Application logs |
| App Service (F1, free) | `civicvoices` | Only serves the short-link redirect |

Cost is roughly $26–40 a month: PostgreSQL about $16, ACR about $5, Container Apps about $5–20. Note: Visual Studio
subscription credits are licensed for development and testing only. For long-term production use, move to a paid
subscription.

Local development runs only on the owner's PC (`http://localhost:3000`). It has demo accounts `member_demo`,
`leader_demo` and `alumni_demo`. **Production has no demo accounts.** To test there, sign up test accounts with invite
codes and delete them in `/admin/users` afterward.

## 2. The admin account and signing in

- **Username:** `admin`. The site signs in with usernames, not emails.
- **Password:** the `seedAdminPassword` set at the first deploy. It is stored only on the owner's PC, in
  `C:\Users\xiangz\.civic-voices\azure-params.json` (not in Git). To show it, run this in PowerShell:

  ```powershell
  (Get-Content "$env:USERPROFILE\.civic-voices\azure-params.json" -Raw | ConvertFrom-Json).parameters.seedAdminPassword.value
  ```

- If you already changed the password on the site, use your new password. Deploys **never** overwrite an existing
  admin's password.
- **Sign in:** open `/login`, fill in **Username** and **Password**, and click **Sign in**. Advisors and Student Leaders
  then see **Admin console** in the left sidebar and in the avatar menu (top right).
- **Change the password:** use the **Password** section of `/hub/settings`, or open `/change-password`. Change it right
  after the first sign-in and keep it in a password manager.
- As of 2026-12-06, production has **1 admin** (`admin`) and 1 regular member.

**If the admin forgets the password:** an admin can reset **other people's** passwords in `/admin/users`, but not their
own. If the only admin forgets theirs, the integrator (Copilot session) has to fix it directly in the database. That is
why a second trusted adult should be added as a second admin (see 7.10).

## 3. Roles and permissions

There are 5 roles (the label on screen is in parentheses):

| Role | For | In short |
| --- | --- | --- |
| `admin` (**Advisor / Admin**) | The advisor and other trusted adults | Every permission |
| `leader` (**Student Leader**) | Student officers | Everything a member can do, plus: teach classes, post announcements to members, plan events, look after the resource library, moderate content, run meetings, host Live Quiz, review and publish blog posts, edit courses and quizzes |
| `member` (**Member**) | Students | Attend classes and turn in assignments, learn, practice, write, post and share (moderated), sign up for events, check in at meetings, log volunteer hours, earn XP and badges |
| `alumni` (**Alumni**) | Graduates | Same as a member (the future Yearbook will add an alumni section) |
| `guest` (**Guest**) | Parents, guest speakers | Courses, practice, Live Quiz, and reading announcements, events and the library. Can't join classes, sign up, post or earn rewards |

The invite code someone signs up with decides their role. The advisor can change it later in `/admin/users`. Invite
codes can't create an admin.

Account states (on top of the role):

- **Waiting for parent**: the student signed up as 12 or younger, and the advisor hasn't confirmed a parent's
  permission yet. They can't post, turn in class work, share, write blog posts or send feedback. They can still learn,
  practice, join classes, sign up for events, RSVP, check in at meetings, log volunteer hours and earn XP. The restriction is lifted as soon as the advisor confirms (see 4.5).
- **Paused**: the account can't sign in, and every permission is off.

Permission table:

| What | admin | leader | member / alumni | guest |
| --- | --- | --- | --- | --- |
| Courses, practice, daily challenge, speech timer and Table Topics | ✓ | ✓ | ✓ | ✓ |
| Join a Live Quiz | ✓ | ✓ | ✓ | ✓ |
| Search, calendar, announcements, resource library, help center | ✓ | ✓ | ✓ | ✓ |
| Join a class and turn in assignments | — ⁴ | ✓ | ✓ ¹ | — |
| Sign up for events, vote on event ideas | ✓ | ✓ | ✓ | — |
| Read the forum, Q&A, meeting schedule, volunteer listings, public blog | ✓ | ✓ | ✓ | ✓ |
| Post, reply, ask, answer, react, keep a speech log, share resources, event ideas and drafts | ✓ | ✓ | ✓ ¹ | — |
| Write and submit posts in Blog Studio | ✓ | ✓ | ✓ ¹ | — |
| RSVP and check in at meetings, log volunteer hours, earn XP and badges | ✓ | ✓ | ✓ | — |
| Send feedback (the top-bar **Feedback** button) | ✓ | ✓ | ✓ ¹ | ✓ |
| Host a Live Quiz | ✓ | ✓ | — | — |
| Create classes and run them (students, sessions, assignments, grades) | ✓ every class | ✓ the ones they teach | — | — |
| Post announcements to members or leaders | ✓ | ✓ | — | — |
| Public news, public events, courses on the public website, site banner | ✓ | — | — | — |
| Plan events; look after the resource library | ✓ | ✓ ² | — | — |
| Moderation and reports | ✓ | ✓ ² | — | — |
| Review and publish blog posts (Blog review) | ✓ | ✓ ² | — | — |
| Manage meetings (check-in, attendance roster, CSV, cancel, agenda and minutes) | ✓ | ✓ | — | — |
| Edit courses and quizzes | ✓ | ✓ | — | — |
| Approve volunteer hours, manage volunteer listings | ✓ ³ | — | — | — |
| Members, invite codes, site settings, insights, audit log, feedback inbox | ✓ | — | — | — |

¹ Not while **Waiting for parent**.
² Student Leaders can't review, publish or hide their **own** content, and can't see who filed a report.
³ An admin can't approve their own volunteer hours; another admin has to.
⁴ The advisor runs every class, so there's no need to join one.

## 4. Getting started as the advisor: bringing students in

### 4.1 Check the site switches (`/admin/settings` → **Club switches**)

| Switch | Default | What it does |
| --- | --- | --- |
| **Sign-ups with invite codes** | Open | Set to **Paused** and nobody can sign up, even with a valid invite code. Handy between terms |
| **Pre-moderation** | On | New posts from members and alumni wait until a Student Leader or the advisor approves them. Posts flagged by the word/personal-info filter always wait. Posts by admins and leaders publish right away |
| **Leaderboards** | On | Leaderboards list only members who turned on **Show me on club leaderboards** in their settings; turn it off to hide leaderboards for everyone |

Changes take effect immediately and are recorded in the audit log.

### 4.2 Tell everyone something

**News to read or confirm** goes in an announcement (`/admin/announcements`, see section 5). Everyone gets one notification.

**One short line at the top of every members page** is the site banner (`/admin/settings` → **Site banner**). It notifies nobody:

1. Fill in **Message** (required, up to 280 characters).
2. Optionally add a link, using a path inside the site such as `/meetings`. The banner then gets a "Details" link.
3. Pick a **Style**: **News**, **Celebration** or **Important** (cancellations and urgent changes).
4. Click **Show banner**. **Take it down** removes it. A published announcement can also be shown as the banner from its own page.

### 4.3 Create invite codes (`/admin/invites`)

1. **Who is it for?** Choose **Student member**, **Student Leader**, **Alumni** or **Guest**.
2. **How many people can use it?** Use 1 for a single student, or 5, 10 or 30 to share one code with a group.
3. **Expires after:** 1 week, 30 days (default), 90 days, 6 months or Never.
4. Optionally add a **Private note**, e.g. "Spring cohort". Only advisors see it.
5. Click **Create invite**. The page then shows the **Invite code** and the **Sign-up link**. Use **Copy code** or **Copy link**
   to send them, or print the invite card with a QR code (scanning it fills in the code).
6. You can **Revoke invite** at any time from the invite list.

### 4.4 How a student signs up (`/signup`, or by scanning the card's QR code)

They fill in:
1. **Invite code** (already filled in from the link or QR code).
2. **Display name**: first name + last initial, e.g. "Maya R.".
3. **Username**, e.g. `maya_r`.
4. **Password**.
5. **Grade**: Grade 6–12, or Adult / alumni.
6. **Are you 13 or older?** (students only).

Then they agree to the community guidelines and privacy notice and click **Join Civic Voices**, which takes them
straight to **My Hub**. Students who choose **No, I'm 12 or younger** start in the **Waiting for parent** state.

### 4.5 Confirm parent consent (students 12 or younger)

- **Needs your attention** on `/admin` shows "N members waiting for parent consent". Click **Confirm** to open
  `/admin/users?consent=pending`.
- After you receive a parent's permission in writing (an email or a signed note), click **Confirm consent** on the student's row, then
  **Yes, consent received**. The student can post right away (still moderated) and gets a notification.
- The row menu's **Parent consent…** can also set any state: Waiting for parent, Parent confirmed or Not needed.

### 4.6 Make someone a Student Leader

Either sign them up with a Student Leader invite, or go to `/admin/users`, open the row menu, choose **Change role…**,
pick Student Leader, and click **Save role**. They get a notification. The screen warns that advisor access is for
trusted adults only; students should be Student Leaders.

## 5. The Admin console, page by page (`/admin`)

The left menu depends on permissions. Student Leaders see Overview, Announcements, Classes, Courses, Quizzes, Moderation, Reports,
Blog review, Resources, Meetings and Events. Admins also see Insights, Feedback, Volunteer hours, Members, Invites, Settings and
Audit log. **Search** (Ctrl+K) finds any page.

### Overview (`/admin`)

**Needs your attention** is your to-do list. Click an item to go straight to it. Items appear when there is:
- a class session you teach today, or class work to grade;
- feedback waiting for a reply;
- a post waiting for approval;
- an open report;
- a blog takedown request;
- a member waiting for parent consent;
- a blog post to review;
- volunteer hours to approve;
- a paused sign-up switch;
- no active invite code;
- a library link nobody has checked for six months;
- an event idea nobody has answered.

The page also shows:
- **Next club meeting**, with going and checked-in counts;
- **At a glance**: members, active invites, posts to review, open reports;
- **Quick actions** (post an announcement, start a class, plan an event, create an invite), member search and the role
  breakdown;
- **Recent activity**: latest actions, described in plain words.

### Announcements (`/admin/announcements`)

Official club news. Tabs: Published, Scheduled, Drafts, Archived.

1. **New announcement** → fill in **Title** and **Announcement**, and pick a **Category**.
2. **Who can see it:** **Members**, **Leaders** or **Public** (advisor only: it also appears on `/news`, the home page and RSS).
3. Optional: **Ask readers to confirm** (you see who hasn't yet), an end date, a button with a link.
4. **Publish now**, or choose **At a set time** and **Schedule**. Everyone who can see it gets one notification.

On a live announcement you can **Edit**, **Pin to the top**, **Show as site banner** (advisor) or **Take it down** (and
**Restore** it later).

### Classes (`/admin/classes`)

Teacher-led classes with sessions, materials, assignments and grades. Student Leaders see only the classes they teach.

1. **New class** → title, summary, how students join (open, with a code, or added by a teacher), usual time, place and online
   room. It can follow one of the courses. **Create draft class**.
2. **Sessions** → **Add sessions**: one, or a weekly series. **Materials**: handouts, links, courses, quizzes, library items.
3. **Publish class**, then share the class code or its QR code.
4. **During a session:** open it and mark attendance (**Mark everyone present**, then fix exceptions). Students see **Join class**
   for an online session from 15 minutes before the start. Add a recap afterward.
5. **Assignments** → **New assignment** → **Publish assignment**. **Start grading** opens each student's work: **Save** keeps the
   score and feedback private, **Return to student** shows them.
6. **Gradebook** shows everything at a glance and downloads as CSV. **Archive class** when it's over.

### Events (`/admin/events`)

Workshops, talks, trips and projects.

1. **New event** (or **Plan this event** on a member's idea) → date, place, online room, **Spots**, waitlist, note for families.
   **Save draft**, then **Publish**.
2. **Who can see it:** members, or the public website too (advisor only).
3. **Sign-ups** lists people and the waitlist (also as CSV). **Helpers** adds roles such as "Set up chairs". **Send reminder** once.
4. **Check-in** on the day works like a club meeting: code, QR and **Projector view**, or **Mark present**. Then write the **Recap**.
5. **Cancel event** needs a reason and tells everyone who signed up; **Restore event** undoes it.

### Resources (`/admin/resources`)

The library of links, guides and templates (102 starter items in 11 collections). Approve what members share, **Add a club pick**, choose staff
picks, build collections, and open **Links to check** now and then.

### Insights (`/admin/insights`, admins only)

Trends without student names: active members, attendance, lessons, quizzes, classes, events, community. **Member report (CSV)**
downloads one row per member (attendance, courses, service hours; no scores, no emails). Every download is in the audit log.

### Feedback (`/admin/feedback`, admins only)

Feedback members send with the top-bar **Feedback** button. The kinds are **Something's broken**, **An idea**,
**Content fix** and **Something else**.

- **Reply.** You can reply, write internal notes (members never see them) and hide a reply.
- **Status.** Move it through New → Seen → Planned → In progress → Done, or Closed (not planned).
- **Updates.** Publish "You said, we did" posts on the updates page.

The AI dev assistant (the Copilot integrator session) can also read and answer feedback; its replies are labeled AI.
Only the author, admins and the AI assistant can see a piece of feedback, and the AI never sees real names.

### Moderation (`/admin/moderation`)

Content waiting for review: forum posts, Q&A, shared resources, event ideas, shared drafts, speech logs, and the feedback members
give each other. Resources always wait here, even with pre-moderation off. Each item shows its full text and has:
- **Approve**: publishes exactly the text you read. If the author changed it meanwhile, you're asked to read it again.
- **Hide**: hides it. You can add a note, and approve it later.
- **Don't approve**: the author gets a gentle private notice with a link to change it, and doesn't see your note.

Blog posts aren't reviewed here; they're reviewed in Blog review.

### Reports (`/admin/reports`)

Reports members file with the report button. They're confidential: Student Leaders don't see who reported. The report keeps what
the post said when it was reported, even if the author changes or deletes it, until you close the report. Ways to handle one:
- **Hide & resolve**: hide the content and close the report.
- **Dismiss report**: the content is fine.
- **Mark resolved**: you handled it another way, e.g. by talking with the student.

### Meetings (`/admin/meetings`)

The list shows every meeting in the term (Upcoming / Past / All) with going, maybe and present counts. Use **Add a
special meeting** for an extra meeting, and **Calendar feed** for the subscription link. Open a meeting
(`/admin/meetings/<date>`) to:

- **Run check-in.**
  1. Choose 15, 30 or 60 minutes under **Keep it open for** and click **Open check-in**. A large code appears.
  2. **Copy check-in link** copies the link.
  3. **Projector view** goes full screen with the QR code, countdown and checked-in count; press Esc to exit.
  4. **Close check-in** ends it early.

  **Check-in can only be opened on the meeting day.**
- **Keep the attendance roster.** Filter and search it. **Mark present** / **Mark absent** fixes attendance by hand,
  and marking someone present gives the same XP as checking in.
- **Write the agenda and minutes.** The agenda is for before the meeting; minutes are for after it.
- **Change the time or place.** Everyone who RSVP'd is notified.
- **Send reminder**, once per meeting.
- **Export and cancel.**
  - **Attendance CSV** exports attendance, with no emails.
  - **Cancel meeting…** needs a reason and notifies RSVPs. A meeting can't be cancelled once anyone has checked in.
  - **Restore meeting** undoes a cancellation.
  - Special meetings can also be deleted with **Delete special meeting**.

### Courses (`/admin/courses`)

1. **New course** creates a draft course.
2. **Add lesson** adds lessons, each with short checks.
3. Publish the lessons and the course.

**Preview course** and **Preview lesson** show them as members will. 10 courses and 50 lessons are already published. The advisor's
switch **Show on the public website** decides which courses anyone can see at `/courses` (outline and first lesson). While a
course is public, only the advisor can change what visitors read; leaders can still write draft lessons and take things down.

### Quizzes (`/admin/quizzes`)

**Create quiz** supports four question types, with explanations and sources. Published quizzes appear in Practice and
can be used for Live Quiz. 14 quizzes with 168 questions are already published.

### Blog review (`/admin/blog`)

Filters: In review / Changes requested / Published / Not published. Open a post to decide.

- **Posts waiting for review:**
  - **Publish** puts it on the public blog. If the filter flagged it, tick the confirmation first.
  - **Request changes** sends it back: write a kind, specific note in **Your note to the writer**, then click **Send
    note**.
  - **Decline** turns it down.
- **Live posts:**
  - **View on the blog** opens the public page.
  - **Edit post** changes the live post directly.
  - **Unpublish** takes it down and returns it to the writer. If the writer asked for it, it becomes their private draft again.

A banner at the top flags writers' takedown requests. Student Leaders can't review their own posts.

### Volunteer hours (`/admin/volunteer`, admins only)

- **The queue.** It opens on entries waiting for review, oldest first. You can also view Approved, Not approved and All.
- **Approve.** Click **Approve** (the note is optional), then **Approve hours**. The member gets 10 XP per hour, plus a
  badge at 5 and at 20 total hours.
- **Don't approve.** You must write a note.
- **Change your mind.** You can change a decision later; XP already given is never taken back.
- **Listings.** `/admin/volunteer/opportunities` manages the volunteer listings (18 verified Bellevue/Eastside
  opportunities today). Use **Add opportunity** to add one; you can also edit, archive and restore. Listings can't
  include emails, phone numbers or social handles, only a link to the organization's own page.

### Members (`/admin/users`, admins only)

Search, filter by role, consent and account status, and sort. Each row's menu has:
- **Change role…**
- **Parent consent…**
- **Edit name & grade…**
- **Reset password…** — creates a temporary password. Give it to the student in person; they must choose a new
  password at their next sign-in.
- **View activity**
- **Pause account…** — you can set a number of days and a reason (only advisors see it). **Unpause account…** undoes it.
- **Delete account…** — permanent, and you have to type to confirm. If a student just needs a break, pause instead.

Admins can't change their own role. The last admin can't be demoted, paused or deleted.

### Invites (`/admin/invites`, admins only)

See 4.3.

### Settings (`/admin/settings`, admins only)

See 4.1 and 4.2.

### Audit log (`/admin/audit`, admins only)

Who did what, and when: members, invites, moderation, settings, announcements, classes, courses, events, resources, meetings,
blog, volunteer hours, feedback and more.
Filter by person and by action type.

## 6. The members area (what students use)

The left menu has 4 groups: Home, Learn, Community and Club. **Search** (Ctrl+K) in the top bar finds lessons, classes, events,
posts and pages. **Help** (`/hub/help`, in the avatar menu) answers common questions for each role, and **How to use this
page** at the bottom of every page opens the matching part of the user guide (`/guide`).

### Home

- **My Hub** (`/hub`), in the order of "what do I do next?":
  - **Happening now**, while a class, meeting or event is in progress.
  - **Next club meeting**: RSVP directly, and use **Check in now** while check-in is open. **Your week** lists the next seven days.
  - **Announcements** that are new, pinned or need a confirmation.
  - Your classes and due work, events, the next lesson, your draft, the daily challenge and recent discussions.
  - Private progress: level, XP, weekly streak, badges and service hours. The first visit of the day earns a little XP.
- **Calendar** (`/hub/calendar`): meetings, own classes, due dates and events by month or as a list. **Subscribe** adds the club's
  public dates to Google, Apple or Outlook Calendar.
- **Announcements** (`/announcements`): official club news. Some ask for **I've read this**.
- **Achievements** (`/hub/achievements`): badges, levels, XP history, and **Ways to earn XP** (how much XP each action
  gives).
- **Feedback** (`/feedback`): your own feedback and the replies to it. The **Feedback** button is in the top bar on
  every page.
- **Top right:** the notification bell and the avatar menu. Personal settings are at `/hub/settings`:
  - **Profile**: display name and avatar.
  - **Privacy**: the **Show me on club leaderboards** switch.
  - **Appearance**: light, dark, or match the device.
  - **Password**.
- **Profile pages** (`/u/<username>`): other people see only the display name, avatar, role, grade and badges. Scores
  and progress are visible only to the member and admins.

### Learn

- **Classes** (`/classes`): join with the teacher's code under **Join a class**, or join an open class. A class has its sessions (with
  **Join class** for online ones), materials, assignments and grades. Work saves by itself; **Turn in** hands it in, and **Take it
  back** undoes that before it's graded. Scores and feedback appear once the teacher returns the work.
- **Courses** (`/learn`): 10 short courses (writing, speaking, debate, civics, AI). Each lesson has private notes and ends with 3 short checks;
  progress saves automatically. Finishing a course gives a printable certificate. Anyone can check its code at `/certificates`,
  which confirms the course and date but never shows the name. **My learning** collects progress, notes and certificates.
- **Practice** (`/practice`): 14 quizzes. You can reload in the middle of a quiz and pick up where you left off. The
  daily challenge is at `/practice/daily`, and your history at `/practice/history` (only you can see it).
- **Live Quiz** (`/live`): a Kahoot-style quiz played together at meetings.
  - **Students** enter the 6-digit PIN from the big screen under **Join your room**.
  - **Hosts** (Student Leaders or the advisor):
    1. Click **Host a quiz** and pick one under **Choose a published quiz**. The big screen shows the PIN.
    2. Click **Start quiz** when everyone has joined.
    3. For each question, click **Reveal answer**, then **Next question**.
    4. After the last question, click **Finish & show results**.

    **Close room** ends the quiz early.
  - Results only show people who opted in to leaderboards.
- **Speech Studio** (`/speech`):
  - **Timer** (`/speech/timer`): green/yellow/red lights, full screen.
  - **Table Topics** (`/speech/topics`): draw from 150 impromptu topics.
  - **Speech log**: a private log; add an entry with **Log a speech** (`/speech/log/new`).
  - **Reviewers**: on a log, **Choose your reviewers** lets you invite up to 5 classmates to give feedback. **Revoke**
    removes one at any time. Invited reviewers write their feedback at `/speech/feedback`.
  - Logs and feedback are both moderated.
- **Writing Lab** (`/writing`): start from a prompt or a blank page. Drafts are private and save by themselves, with versions to go back
  to. **Ask for feedback** shares one version with members after a moderator approves it; classmates answer with a glow, a grow and a
  question. A finished piece can go to Blog Studio.

### Community

- **Forum** (`/forum`):
  - **Categories** (6): Introductions, Speech Practice, Writing Workshop, Civic Ideas, Volunteering & Projects, Lounge.
  - **Start a thread:** click **Start a discussion**, pick a category, fill in **Title** and **Your post** (Markdown
    works), then click **Post discussion**. With pre-moderation on, it shows **Awaiting approval**.
  - **Reply:** **Your reply** → **Post reply**.
  - **Reactions:** thumbs up, party popper, light bulb and sparkling heart.
  - **Your own posts:** authors can edit or delete them.
  - **Staff tools:** in the **More actions for this discussion** menu, Student Leaders and the advisor can **Pin to
    top**, **Lock replies**, approve or hide.
  - There's a keyword search, and every post has a report button.
- **Q&A** (`/qa`):
  - **Ask:** **Ask a question** (`/qa/ask`) → fill in **Your question** and **Details (optional)**, and pick 1–3 topics
    (Writing, Speaking, Civics, Volunteering, Club, Site help, Other). Turning on **Ask the advisor** notifies the
    advisor. Then click **Post question**.
  - **Answer:** **Your answer** → **Post answer**.
  - Anyone can mark an answer **Helpful**. The asker can pick one with **Accept answer** (and **Unaccept** it).
  - Filters: All, Unanswered, Answered, Mine.
- **Resources** (`/resources`): links, guides and templates by topic, with collections and staff picks. Members can **Save** them, mark
  them helpful, and **Share a resource**; shared ones appear after a moderator approves them.
- **Blog Studio** (`/studio/blog`):
  - **Write:** click **New post**, fill in **Title**, **Summary (optional)** and **Your post** (Markdown), and pick a
    cover emoji, a color and up to 3 topics.
  - **Submit:** **Save draft** → **Submit for review** → **Send for review**. The post needs at least 200 characters.
  - **Changes requested:** you'll see the reviewer's note. Make your changes, then click **Resubmit for review**.
  - **Your own posts:**
    - Withdraw a post while it's in review.
    - Delete a post that isn't published.
    - Use **Ask to take it down** for a published one.
  - The public blog (`/blog`) shows display names only and has no comments.

### Club

- **Meetings** (`/meetings`):
  - **The next meeting:** a countdown; **Will you be there?** (Going / Maybe / Can't make it); an anonymous "N going";
    **Add to calendar**.
  - **The term:** every meeting grouped by month, with minutes for past meetings.
  - **Your attendance:** your own record, which only you and the club team can see.
  - **Checking in:** at the meeting, open `/meetings/check-in`, type the 6-character code from the screen (or scan the
    QR code), and click **Check in**. "You're checked in!" means it worked and you earned XP. Your first meeting and a
    perfect month earn badges.
- **Events** (`/hub/events`): **Sign up**, or **Join the waitlist** when it's full; **Cancel my spot** if plans change. Take a helper role,
  check in with the code on the day, read recaps. Under **Ideas**, suggest an event and vote for others.
- **Volunteer** (`/volunteer`):
  - **Browsing:** 18 verified opportunities. Filter by category (Environment, Community, Education, Civic, Arts,
    Health) and by age. Each listing links to the organization's website (opens in a new tab) and has **Log hours
    here**. Every list reminds students to check with a parent first.
  - **Logging hours** (`/volunteer/hours`): fill in **Where did you serve?**, **What did you do?**, **Date** (within the
    last year, not in the future), **Hours** (0.25–12 in quarter-hour steps, at most 12 hours a day) and **Reflection
    (optional)**, then click **Log hours**.
  - **After logging:** you can edit or delete an entry while it waits for review. Approved entries appear in your
    service record (`/volunteer/summary`), grouped by school year, with **Print or save as PDF**.

## 7. Common tasks

**7.1 Weekly meeting check-in (on the meeting day)**

1. In `/admin/meetings`, open today's meeting.
2. Choose 30 minutes under **Keep it open for**, click **Open check-in**, then **Projector view** to show it on the big
   screen.
3. Students scan the QR code with their phones, or open `/meetings/check-in` and type the 6-character code.
4. The roster updates live. Use **Mark present** for anyone without a phone.
5. Click **Close check-in** at the end, and export the **Attendance CSV** if you need it.

The term starts 2027-01-05: Tuesdays 4:20–5:20 PM, 18 meetings (none on 2/2, 2/16 and 4/13). Every meeting has a title and an agenda already; what you change on the site stays. To try check-in before the term starts, **Add a special
meeting** for today, then delete it afterward.

**7.2 A holiday or a last-minute cancellation**

1. In `/admin/meetings`, open the meeting and click **Cancel meeting…**.
2. Write the reason, e.g. "No meeting — spring break". Members who RSVP'd are notified, and calendar subscriptions show
   it as cancelled.
3. To undo it, click **Restore meeting**.

You can also show an **Important** site banner in Settings.

**7.3 Host a Live Quiz:** see section 6 → Learn → Live Quiz.

**7.4 Review a student's blog post**

1. In `/admin/blog` → In review, open the post and read it.
2. If it's ready, click **Publish**. If it needs work, click **Request changes** and write specific, kind advice.
3. When a writer asks for a takedown, click **Unpublish**.

**7.5 Handle a report:** in `/admin/reports`, read the content first.
- If it breaks the rules: **Hide & resolve**.
- If it's fine: **Dismiss report**.
- If you've already talked it through in person: **Mark resolved**.

**7.6 Approve posts with pre-moderation on:** in `/admin/moderation`, go through each item with **Approve**, **Hide**
or **Don't approve**. You can also use Approve in the **More actions** menu on the post's own page.

**7.7 Approve volunteer hours:** in `/admin/volunteer`, check the hours, date and organization.
- If it looks right: **Approve** → **Approve hours**.
- If not: **Don't approve**, with a clear reason, e.g. "Please log each Saturday as its own entry".

**7.8 A student forgot their password**

1. In `/admin/users`, find the student and choose **Reset password…** → **Reset password**.
2. Copy the temporary password and give it to them in person.

They will be asked to choose a new password when they sign in.

**7.9 Pause or delete an account:** if someone breaks the guidelines, choose **Pause account…**. You can set a number of
days, and the reason is visible to advisors only. **Unpause account…** restores access. **Delete account…** can't be
undone; a pause is usually enough. Either way, their event spots go to the next person in line (a pause that ends before the
event keeps the spot), and announcements they had scheduled go back to **Drafts**.

**7.10 Add a second admin (recommended)**

1. Have the other teacher sign up with a **Student member** or **Student Leader** invite, choosing **Adult / alumni** as
   their grade.
2. In `/admin/users`, open their row menu, choose **Change role…**, pick **Advisor / Admin**, and click **Save role**.

The two admins can then reset each other's passwords and approve each other's volunteer hours.

**7.11 Pause sign-ups between terms:** in Settings, set **Sign-ups with invite codes** to **Paused**. Set it back to
Open when the new term starts.

**7.12 See what someone did:** choose **View activity** in their `/admin/users` row menu, or filter `/admin/audit`.

**7.13 Answer member feedback:** open the feedback in `/admin/feedback`, reply and update the status. You can also ask
the integrator Copilot session to "check feedback"; the AI will help reply, and its replies are labeled AI.

**7.14 Start a class:** `/admin/classes` → **New class** → **Create draft class** → add sessions → **Publish class** → give students
the code (or print its QR). See section 5 → Classes.

**7.15 Announce something important and know who read it:** `/admin/announcements` → **New announcement** → turn on **Ask readers to
confirm** → **Publish now**. Its page then lists who hasn't confirmed yet.

**7.16 Plan an event:** `/admin/events` → **New event** → **Save draft** → **Publish**. For families and visitors, choose **Public**
(advisor only); the public page shows spots left, never names.

**7.17 See how the club is doing:** `/admin/insights`, or the **Member report (CSV)** for service or attendance records.

## 8. Safety and privacy rules (built into the design)

- **No private messages and no uploads.** Students can't upload images or files (blog covers are emoji). Emails are
  never shown anywhere.
- **Private progress.**
  - Learning progress, scores and volunteer hours are private: only the member and admins can see them.
  - Class work, grades and class attendance are visible to the student, that class's teachers and admins.
  - Lesson notes and writing drafts are visible only to the student (a draft: until they share a version).
  - Meeting and event attendance is visible to the member, Student Leaders and admins.
  - Other members see only anonymous counts.
- **Opt-in leaderboards.** Each member turns them on in their own settings.
- **Parental consent.** Students 12 or younger can post only after the advisor confirms a parent's permission.
- **Moderation.** Everything students publish has a moderation status and a report button. The word and
  personal-information filter automatically holds suspicious content for review.
- **Public pages name no student**, except the display name on a blog post. Students can ask for their posts to be taken down.
  Public news is signed by the club, public events show only the spots left, and the certificate check shows no name.
- **No video in the app.** Online classes and events open the teacher's own meeting tool. Only the class, or people who signed up, see
  the link, from 15 minutes before the start.
- **Reports keep their evidence.** Changing or deleting a reported post doesn't hide it from moderators.
- **Student Leaders** can't moderate their own content, and can't see who filed a report.
- **No email.** The site sends no emails; all reminders are notifications in the site (the bell, top right).

## 9. Not built yet

- **M4 Play** (Farm, Kitchen, Arcade, leaderboard games, club goals): on hold by the owner's decision on 2026-12-06; not
  started until the owner asks.
- **M5:** Yearbook, a custom domain, monitoring alerts and more.
- Open items and known issues: `docs/PROJECT_PLAN.md`, section 3 (Backlog).

## 10. Operations quick reference

- **Deploys.** After a push to `main`, GitHub Actions runs lint, typecheck, unit tests, a build and browser tests.
  If they pass, it deploys a new version automatically. Docs-only changes don't trigger a deploy.
- **Database updates.** Each new version runs database migrations and seed data automatically when its container
  starts. Existing data and the admin password are never overwritten.
- **Is it healthy?**
  - Open `/api/health`.
  - In the Azure portal, open `ca-civic-voices` → Revisions (versions) and Log stream (live logs).
  - On GitHub, check Actions (deploy history).
- **Secret files on the owner's PC.** Never share them and never commit them to Git.
  - `C:\Users\xiangz\.civic-voices\azure-params.json`: database, admin and sign-in secrets.
  - `C:\Users\xiangz\.civic-voices\agent-api.json`: the AI feedback assistant's token.
- **Changes and bug fixes.** Ask in the Copilot integrator session. Members can also use the Feedback button; the
  integrator session checks feedback at the start of every session.
- **More.** Progress and plans are in `docs/PROJECT_PLAN.md`, product design and decisions in
  `docs/PRODUCT_DESIGN.md`, and technical conventions in `docs/ARCHITECTURE.md`.
