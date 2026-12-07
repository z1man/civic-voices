# Civic Voices — Owner & Advisor Quick Guide

> Updated 2026-12-06, after M3 (production build `2b25b56`). Update this file whenever features change.
> ⚠️ This repository is **public**, so this guide **never contains passwords**. It only says where they are stored and
> how to view them.
> The site's UI is in English. **Bold text** below is the exact label of a button, field or title on screen.
> For every role's actions step by step, see the detailed [Role Guide](ROLE_GUIDE.md).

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
| Health check | `<website>/api/health` (healthy when it shows `"status":"ok"` and `"db":"up"`) |
| Public blog / RSS / calendar subscription | `/blog`, `/blog/feed.xml`, `/calendar.ics` |
| Code repository (public) | https://github.com/z1man/civic-voices |
| Azure portal (resource group) | https://portal.azure.com/#resource/subscriptions/efae4e59-e2a1-4f9c-8427-b8bde9dbdf6e/resourceGroups/rg-civic-voices/overview |

Public pages (no sign-in needed): home `/`, `/about`, `/schedule` (the term's meeting calendar), `/join`, `/faq`,
`/guidelines` (community guidelines), `/privacy` (privacy notice), `/blog`.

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
| `leader` (**Student Leader**) | Student officers | Everything a member can do, plus: moderate content, run meetings, host Live Quiz, review and publish blog posts, edit courses and quizzes |
| `member` (**Member**) | Students | Learn, practice, post (moderated), submit blog posts, check in at meetings, log volunteer hours, earn XP and badges |
| `alumni` (**Alumni**) | Graduates | Same as a member (the future Yearbook will add an alumni section) |
| `guest` (**Guest**) | Parents, guest speakers | Read-only: courses, practice, Live Quiz. Can't post and earns no rewards |

The invite code someone signs up with decides their role. The advisor can change it later in `/admin/users`. Invite
codes can't create an admin.

Account states (on top of the role):

- **Waiting for parent**: the student signed up as 12 or younger, and the advisor hasn't confirmed a parent's
  permission yet. They can't post, write blog posts or send feedback. They can still learn, practice, RSVP, check in at
  meetings, log volunteer hours and earn XP. The restriction is lifted as soon as the advisor confirms (see 4.5).
- **Paused**: the account can't sign in, and every permission is off.

Permission table:

| What | admin | leader | member / alumni | guest |
| --- | --- | --- | --- | --- |
| Courses, practice, daily challenge, speech timer and Table Topics | ✓ | ✓ | ✓ | ✓ |
| Join a Live Quiz | ✓ | ✓ | ✓ | ✓ |
| Read the forum, Q&A, meeting schedule, volunteer listings, public blog | ✓ | ✓ | ✓ | ✓ |
| Post, reply, ask, answer, react, keep a speech log | ✓ | ✓ | ✓ ¹ | — |
| Write and submit posts in Blog Studio | ✓ | ✓ | ✓ ¹ | — |
| RSVP and check in at meetings, log volunteer hours, earn XP/coins/badges | ✓ | ✓ | ✓ | — |
| Send feedback (the top-bar **Feedback** button) | ✓ | ✓ | ✓ ¹ | ✓ |
| Host a Live Quiz | ✓ | ✓ | — | — |
| Moderation and reports | ✓ | ✓ ² | — | — |
| Review and publish blog posts (Blog review) | ✓ | ✓ ² | — | — |
| Manage meetings (check-in, attendance roster, CSV, cancel, agenda and minutes) | ✓ | ✓ | — | — |
| Edit courses and quizzes | ✓ | ✓ | — | — |
| Approve volunteer hours, manage volunteer listings | ✓ ³ | — | — | — |
| Members, invite codes, site settings, audit log, feedback inbox | ✓ | — | — | — |

¹ Not while **Waiting for parent**.
² Student Leaders can't review, publish or hide their **own** content, and can't see who filed a report.
³ An admin can't approve their own volunteer hours; another admin has to.

## 4. Getting started as the advisor: bringing students in

### 4.1 Check the site switches (`/admin/settings` → **Club switches**)

| Switch | Default | What it does |
| --- | --- | --- |
| **Sign-ups with invite codes** | Open | Set to **Paused** and nobody can sign up, even with a valid invite code. Handy between terms |
| **Pre-moderation** | On | New posts from members and alumni wait until a Student Leader or the advisor approves them. Posts flagged by the word/personal-info filter always wait. Posts by admins and leaders publish right away |
| **Leaderboards** | On | Leaderboards list only members who turned on **Show me on club leaderboards** in their settings; turn it off to hide leaderboards for everyone |

Changes take effect immediately and are recorded in the audit log.

### 4.2 Post an announcement (same page, **Announcement banner**)

1. Fill in **Message** (required).
2. Optionally add a link, using a path inside the site such as `/meetings`. The banner then gets a "Details" link.
3. Pick a **Style**:
   - **News**, for meeting reminders;
   - **Celebration**, for good news;
   - **Important**, for cancellations and urgent changes.
4. Save. The banner appears at the top of every page in the members area. Use **Remove** to take it down.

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
- After you receive a parent's permission (in person or by email), click **Confirm consent** on the student's row, then
  **Yes, consent received**. The student can post right away (still moderated) and gets a notification.
- The row menu's **Parent consent…** can also set any state: Waiting for parent, Parent confirmed or Not needed.

### 4.6 Make someone a Student Leader

Either sign them up with a Student Leader invite, or go to `/admin/users`, open the row menu, choose **Change role…**,
pick Student Leader, and click **Save role**. They get a notification. The screen warns that advisor access is for
trusted adults only; students should be Student Leaders.

## 5. The Admin console, page by page (`/admin`)

The left menu depends on permissions. Student Leaders see only Overview, Moderation, Reports, Meetings, Courses, Quizzes
and Blog review. Admins see everything.

### Overview (`/admin`)

**Needs your attention** is your to-do list. Click an item to go straight to it. Items appear when there is:
- feedback waiting for a reply;
- a post waiting for approval;
- an open report;
- a blog takedown request;
- a member waiting for parent consent;
- a blog post to review;
- volunteer hours to approve;
- a paused sign-up switch;
- no active invite code.

The page also shows:
- **Next club meeting**, with going and checked-in counts;
- **At a glance**: members, active invites, posts to review, open reports;
- **Quick actions**, member search and the role breakdown;
- **Recent activity**: latest actions, described in plain words.

### Feedback (`/admin/feedback`, admins only)

Feedback members send with the top-bar **Feedback** button. The kinds are **Something's broken**, **An idea**,
**Content fix** and **Something else**.

- **Reply.** You can reply, write internal notes (members never see them) and hide a reply.
- **Status.** Move it through New → Seen → Planned → In progress → Done, or Closed (not planned).
- **Updates.** Publish "You said, we did" posts on the updates page.

The AI dev assistant (the Copilot integrator session) can also read and answer feedback; its replies are labeled AI.
Only the author, admins and the AI assistant can see a piece of feedback, and the AI never sees real names.

### Moderation (`/admin/moderation`)

Content waiting for review: forum posts, Q&A, speech logs and speech feedback, and so on. Each item has:
- **Approve**: publishes it with one click.
- **Hide**: hides it. You can add a note, and approve it later.
- **Don't approve**: the author gets a gentle private notice and doesn't see your note.

Blog posts aren't reviewed here; they're reviewed in Blog review.

### Reports (`/admin/reports`)

Reports members file with the report button. They're confidential: Student Leaders don't see who reported. Ways to
handle one:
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

**Preview course** and **Preview lesson** show them as members will. 6 courses and 30 lessons are already published.

### Quizzes (`/admin/quizzes`)

**Create quiz** supports four question types, with explanations and sources. Published quizzes appear in Practice and
can be used for Live Quiz. 10 quizzes with 120 questions are already published.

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
  - **Unpublish** takes it down and returns it to the writer.

A banner at the top flags writers' takedown requests. Student Leaders can't review their own posts.

### Volunteer hours (`/admin/volunteer`, admins only)

- **The queue.** It opens on entries waiting for review, oldest first. You can also view Approved, Not approved and All.
- **Approve.** Click **Approve** (the note is optional), then **Approve hours**. The member gets 10 XP and 5 coins per
  hour, plus a badge at 5 and at 20 total hours.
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

Who did what, and when: members, invites, moderation, settings, meetings, blog, volunteer hours, feedback and more.
Filter by person and by action type.

## 6. The members area (what students use)

The left menu has 5 groups: Home, Learn, Community, Club and Play.

### Home

- **My Hub** (`/hub`):
  - A greeting and a tip for the day; on meeting days it reminds you of the time.
  - Private stats: XP, coins, weekly streak.
  - The **Next club meeting** card: RSVP directly, and use **Check in now** while check-in is open.
  - Widgets from each module: continue learning, questions you could help with, recent discussions, volunteer hours,
    attendance, blog drafts, and so on.
  - Notifications, badges and a once-a-day check-in reward.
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

- **Courses** (`/learn`): 6 short courses (writing, speaking, civics). Each lesson ends with 3 short checks, and
  progress saves automatically.
- **Practice** (`/practice`): 10 quizzes. You can reload in the middle of a quiz and pick up where you left off. The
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
- **Writing Lab:** not open yet (M5). It shows a "coming soon" page.

### Community

- **Forum** (`/forum`):
  - **Categories** (7): Announcements (only Student Leaders and the advisor can start threads), Introductions, Speech
    Practice, Writing Workshop, Civic Ideas, Volunteering & Projects, Lounge.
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
- **Yearbook:** not open yet (M5).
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
  - **Your attendance:** your own record, which only you can see.
  - **Checking in:** at the meeting, open `/meetings/check-in`, type the 6-character code from the screen (or scan the
    QR code), and click **Check in**. "You're checked in!" means it worked and you earned XP. Your first meeting and a
    perfect month earn badges.
- **Volunteer** (`/volunteer`):
  - **Browsing:** 18 verified opportunities. Filter by category (Environment, Community, Education, Civic, Arts,
    Health) and by age. Each listing links to the organization's website (opens in a new tab) and has **Log hours
    here**. Every list reminds students to check with a parent first.
  - **Logging hours** (`/volunteer/hours`): fill in **Where did you serve?**, **What did you do?**, **Date** (within the
    last year, not in the future), **Hours** (0.25–12 in quarter-hour steps, at most 12 hours a day) and **Reflection
    (optional)**, then click **Log hours**.
  - **After logging:** you can edit or delete an entry while it waits for review. Approved entries appear in your
    service record (`/volunteer/summary`), grouped by school year, with **Print or save as PDF**.

### Play

Farm, Kitchen and Arcade are part of M4, which is **on hold**. They still appear in the menu and open a "coming soon"
page.

## 7. Common tasks

**7.1 Weekly meeting check-in (on the meeting day)**

1. In `/admin/meetings`, open today's meeting.
2. Choose 30 minutes under **Keep it open for**, click **Open check-in**, then **Projector view** to show it on the big
   screen.
3. Students scan the QR code with their phones, or open `/meetings/check-in` and type the 6-character code.
4. The roster updates live. Use **Mark present** for anyone without a phone.
5. Click **Close check-in** at the end, and export the **Attendance CSV** if you need it.

The term starts 2027-01-05: Tuesdays 4:20–5:20 PM, 21 meetings. To try check-in before the term starts, **Add a special
meeting** for today, then delete it afterward.

**7.2 A holiday or a last-minute cancellation**

1. In `/admin/meetings`, open the meeting and click **Cancel meeting…**.
2. Write the reason, e.g. "No meeting — spring break". Members who RSVP'd are notified, and calendar subscriptions show
   it as cancelled.
3. To undo it, click **Restore meeting**.

You can also post an **Important** announcement in Settings.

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
undone; a pause is usually enough.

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

## 8. Safety and privacy rules (built into the design)

- **No private messages and no uploads.** Students can't upload images or files (blog covers are emoji). Emails are
  never shown anywhere.
- **Private progress.**
  - Learning progress, scores and volunteer hours are private: only the member and admins can see them.
  - Meeting attendance is visible to the member, Student Leaders and admins.
  - Other members see only anonymous counts.
- **Opt-in leaderboards.** Each member turns them on in their own settings.
- **Parental consent.** Students 12 or younger can post only after the advisor confirms a parent's permission.
- **Moderation.** Everything students publish has a moderation status and a report button. The word and
  personal-information filter automatically holds suspicious content for review.
- **The public blog and RSS show display names only.** Students can ask for their posts to be taken down.
- **Student Leaders** can't moderate their own content, and can't see who filed a report.
- **No email.** The site sends no emails; all reminders are notifications in the site (the bell, top right).

## 9. Not built yet

- **M4 Play** (Farm, Kitchen, Arcade, leaderboard games, club goals): on hold by the owner's decision on 2026-12-06; not
  started until the owner asks.
- **M5:** Writing Lab, Yearbook, a custom domain, monitoring alerts and more.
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
