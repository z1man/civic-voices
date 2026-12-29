# Civic Voices — Role Guide: who can do what, and exactly how

Updated 2026-12-24 for milestone M6 (the learning platform). This guide lists every action each role can take in
the site and the exact steps in the UI. The owner's quick guide (site addresses, Azure, operations) is
[`USER_GUIDE.md`](USER_GUIDE.md). When a feature or a screen changes, update both guides.

## How to use this guide

- Find your role in the table below and read the parts it lists. Student Leaders and the Advisor can also do everything
  a Member can.
- **Bold text** is the exact label on screen: buttons, fields, menu items and dialog titles.
- Paths like `/admin/users` go after the site address:
  https://ca-civic-voices.happypond-efb65f80.centralus.azurecontainerapps.io (short link:
  https://civicvoices.azurewebsites.net, which redirects there).
- The site has two areas:
  - **The members area** has a left sidebar grouped as Home, Learn, Community and Club.
  - **The Admin console** (`/admin`) is only for Student Leaders and the Advisor. Open it with **Admin console** in the
    left sidebar or in the avatar menu (top right).
- Everything is on the website; there is nothing to install (a phone can add it to its home screen like an app). It works
  on phones, tablets and computers, in light or dark mode.
- This is the detailed reference for the team. The guide for users, with pictures, is on the website: `/guide` (**Guide** in the
  public menu, **How to use this page** at the bottom of members' pages). Short answers are in avatar menu → **Help**
  (`/hub/help`).

## Roles at a glance

| Role (label on screen) | Who it's for | What they can do | Read |
| --- | --- | --- | --- |
| **Advisor / Admin** | The club advisor and other trusted adults | Everything, including members, invites, settings, the audit log, feedback, volunteer approvals | Parts 1–4 |
| **Student Leader** | Student officers | Everything a Member can, plus the classes they teach, announcements for members, events, the resource library, moderation, reports, blog review, meetings, hosting Live Quiz, editing courses and quizzes | Parts 1–3 |
| **Member** | Students | Attend classes, learn, practice, write, post and share (moderated), sign up for events, RSVP and check in, log volunteer hours, earn XP and badges | Parts 1–2 |
| **Alumni** | Graduates | Same as Member (a Yearbook alumni section is planned) | Parts 1–2 |
| **Guest** | Parents, guest speakers | Read and learn: courses, practice, Live Quiz, announcements, events, the library, the forum and Q&A. No classes, sign-ups, posting or rewards | Part 1 and Part 5 |

A person's role comes from the invite code they sign up with. The Advisor can change it later in **Members**
(`/admin/users`). Invite codes can't create an Advisor/Admin: an admin is made by changing an existing account's role.

Account states that change what a role can do:

- **Waiting for parent**: the student chose "12 or younger" at sign-up, and the Advisor hasn't yet confirmed a parent's
  permission. They can learn, practice, RSVP, check in, log volunteer hours and earn rewards, but can't post, write for
  the blog or send feedback until the Advisor confirms (Part 5).
- **Paused**: the Advisor paused the account. The person can't sign in until it's unpaused.
- **Must change password**: after the Advisor resets a password, the person signs in with the temporary password and
  must choose a new one right away.

### Permission matrix

| Action | Admin | Leader | Member / Alumni | Guest |
| --- | --- | --- | --- | --- |
| Courses, practice, daily challenge, speech timer and Table Topics | ✓ | ✓ | ✓ | ✓ |
| Join a Live Quiz | ✓ | ✓ | ✓ | ✓ |
| Search, calendar, announcements, resource library, help | ✓ | ✓ | ✓ | ✓ |
| Join a class and turn in assignments | — ⁴ | ✓ | ✓ ¹ | — |
| Sign up for events, vote on event ideas | ✓ | ✓ | ✓ | — |
| Read the forum, Q&A, meeting schedule, volunteer listings, public blog | ✓ | ✓ | ✓ | ✓ |
| Post, reply, ask, answer, react; keep a speech log; share resources, event ideas and drafts | ✓ | ✓ | ✓ ¹ | — |
| Write and submit blog posts in Blog Studio | ✓ | ✓ | ✓ ¹ | — |
| RSVP and check in at meetings, log volunteer hours, earn XP and badges | ✓ | ✓ | ✓ | — |
| Send feedback with the **Feedback** button | ✓ | ✓ | ✓ ¹ | ✓ |
| Host a Live Quiz | ✓ | ✓ | — | — |
| Create classes and run them (roster, sessions, assignments, grades) | ✓ every class | ✓ classes they teach | — | — |
| Post announcements to members or leaders | ✓ | ✓ | — | — |
| Post public news, make an event public, show the site banner | ✓ | — | — | — |
| Plan events (sign-ups, helpers, check-in, recap) | ✓ | ✓ | — | — |
| Run the resource library (club picks, staff picks, collections) | ✓ | ✓ ² | — | — |
| Moderation queue, reports, inline moderation | ✓ | ✓ ² | — | — |
| Review and publish blog posts | ✓ | ✓ ² | — | — |
| Manage meetings (check-in, roster, CSV, agenda, minutes, cancel) | ✓ | ✓ | — | — |
| Edit courses and quizzes | ✓ | ✓ | — | — |
| Approve volunteer hours, manage volunteer listings | ✓ ³ | — | — | — |
| Members, invites, settings, insights, audit log, feedback inbox | ✓ | — | — | — |

¹ Not while **Waiting for parent**. ² Never on their own content; leaders also can't see who filed a report. ³ Not
their own hours: another admin has to approve them. ⁴ The Advisor runs every class, so there's no need to join one.

## Contents

- Part 1 — Members: getting started, home and learning
- Part 2 — Members: community and club
- Part 3 — Staff tools: Student Leaders and the Advisor
- Part 4 — Advisor / Admin: admin-only tools
- Part 5 — Guests and members waiting for parent consent
- Appendix A — Rewards: XP and badges
- Appendix B — Safety rules everyone should know
- Appendix C — Not built yet

---

## Part 1 — Members: getting started, home and learning

This part covers what everyone does first (the public site, the account), the member's home base (My Hub, search, calendar, achievements, notifications, settings, profile, site feedback) and the learning tools: Classes, Courses, Practice, Live Quiz, Speech Studio and Writing Lab. It is written for the **Member** and **Alumni** roles, which have the same permissions. Labels in bold are the exact words on screen; "quoted" text is a heading or message.

Role notes used throughout:
- **Student Leader** and **Advisor / Admin** can do everything a Member can. Their extra tools (hosting, editing courses and quizzes, moderation) are in their own sections. An admin's role badge in the app reads "Advisor".
- **Guest** (parents, guest speakers): can learn, practice, join live quizzes, use the speech timer and topics, and send site feedback. Guests can't join classes, sign up for events or post, and never earn XP or badges.
- Consent-pending members (signed up as 12 or younger; the advisor hasn't confirmed a parent's permission yet) can read, learn, practice, join classes, sign up for events and earn rewards, but can't turn in class work, post, share, write blog drafts, send site feedback, save speech logs or give feedback.
- Paused accounts can't sign in at all.

### Visitors: the public site

Anyone can read the public pages without an account: club facts, courses, public events, news, the schedule, published blog posts and the club's policies. Everything else is members-only.

#### Browse the public pages
**Who:** Anyone, signed in or not · **Where:** `/`, `/about`, `/faq`, `/guidelines`, `/privacy`
1. Use the top navigation: **Courses**, **Events**, **Schedule**, **News**, **Guide**, **About**, **Join**. On a phone, open the menu button (screen readers: "Open menu"); it also holds the theme switch and **Member sign in**.
2. Home page (`/`): **Join the club** → `/join`, **Meeting details** → `/schedule`, **See how we keep members safe** → `/privacy`. Further down: "Start learning today" with the courses (**All courses**), "Events and news" when there are any (**All events**, **All news**), **Add to calendar**, **All 18 dates**, "Inside the members hub", the latest blog posts (**All posts**), the safety promise and **All questions**.
3. The closing band offers one path per audience: Students (**How to join**), Parents & guardians (**Read the privacy notice**) and Members (**Member sign in**, or **Open My Hub** when you're signed in).
4. `/about`: mission, "At a glance" facts with **Meeting schedule**, "The people behind the club" (**Email Ms. Liu**), connections, values and the safety promise.
5. `/faq`: questions grouped under About the club, Joining, Meetings, The members hub, Safety & privacy. Click a question to open its answer; "Still have a question?" has **Email Ms. Liu**.
6. `/guidelines` (community guidelines) and `/privacy` ("The short version", then nine sections including the "Who can see what" table).
7. Footer: everything public in columns (Learn, Club, Members, Policies & contact), including **Check a certificate** and **Contact Ms. Liu**.

**What happens:** Nothing is saved. Email links open your email app with a subject already filled in.

**Rules & limits:**
- The sun/moon button (screen readers: "Change theme") offers **Light**, **Dark** and **System**; the choice is stored in your browser only.
- Signed-in visitors see **Open My Hub** instead of **Member sign in** in the header.

#### Browse the course catalog
**Who:** Anyone · **Where:** **Courses** in the top navigation (`/courses`, `/courses/[courseSlug]`)
1. Filter with **All**, **Write**, **Speak** or **Engage**, then click a course (**See what's inside**).
2. The course page shows "What you'll learn", every lesson with a summary and its length, the "Sources" and "Who it's for".
3. Click **How to join**, or **Member sign in**, which opens the course after you sign in. When you're already signed in, you see **Open the course** instead.
4. **Share this course** offers **Copy link**, **Email a link** and, on devices that support it, **More options…**.

**Rules & limits:** Read-only. Only the courses that Ms. Liu has put on the public website appear, and lessons after the first are for members. These pages never show the questions, the answers or anything about a member.

#### Read a sample lesson
**Who:** Anyone · **Where:** **Read a sample lesson** on `/courses`, or **Read the first lesson** on a course page (`/courses/[courseSlug]/preview`)
1. Read the lesson and try its activity. "On this page" jumps to a section.
2. The end ("That was lesson 1 of …") says what comes next and what the full course includes, with **How to join** and **Member sign in**.

**Rules & limits:** The first lesson of every course on `/courses` is open in full. The questions, notes and progress need an account. When you're signed in, `/courses` shows **Open my courses** instead of the sample lesson button.

#### Check a certificate
**Who:** Anyone with a certificate or its code · **Where:** `/certificates`, or the QR code on the certificate
1. Scan the QR code. Or open `/certificates`, type the code printed next to the QR code (like `CV-7KQ2-M9XP`) into **Certificate code** and click **Check certificate**.
2. Compare the course and the date with the certificate in front of you. The page never shows who earned it.

**What happens:** A real certificate shows "Valid certificate", the course, the date and the club's name. **See what the course covers** opens the public course page, if the course has one; **Check another code** starts again.

**Rules & limits:** Small letters and missing dashes are fine. "That doesn't look like a certificate code…" means a character is missing or wrong. "We couldn't find that certificate" means no certificate has this code: there's a typo, or the account was deleted. Up to 40 checks per 10 minutes from one network, then "Please wait a moment".

#### See public events
**Who:** Anyone · **Where:** **Events** in the top navigation (`/events`, `/events/<slug>`)
1. Select **Events**. Each card shows the date, the kind of event, how many spots are left, the time and the place. The last card, "Tuesday club meetings", opens the meeting schedule. "Recent events" lists up to six that are over.
2. Select an event to read "What to expect" and, when the organizers added them, the closing time for sign-ups and a note "For families".
3. **Add to calendar** downloads the event as a calendar file. **Share** offers **Copy link** and **Email a link**.
4. Members select **Member sign-up**, or **Sign up in the hub** when they're already signed in. For everyone else there is **How to join the club**.

**What happens:** Nothing is saved, and visitors can't sign up. If an event is cancelled, its page stays and says "This event is cancelled." without the reason.

**Rules & limits:** Only events the Advisor made public are here; any other link says "We couldn't find that event". The place reads "Location shared with members" unless the organizers chose to show it. These pages never show who signed up, who helps, the online link or the recap.

#### Read club news and follow the RSS feed
**Who:** Anyone · **Where:** **News** (`/news`, `/news/<slug>`, `/news/feed.xml`)
1. Select **News** in the top navigation. "Announcements" shows one announcement large (a pinned one, or else the newest), then the others by date. **Previous** and **Next** appear when there are more than nine.
2. Select an announcement to read it. **Share** offers **Copy link** and **Email a link**. **All news** goes back to the list.
3. "Stories from members" shows the three newest blog posts. **All stories** opens the blog.
4. To follow the news, select **RSS feed**, or **Copy feed address** under "Follow the feed", and add the address to a news reader.

**What happens:** Nothing is saved. The feed lists the 20 newest public announcements: title, link, date, category and summary.

**Rules & limits:**
- Announcements are signed "Civic Voices", never with a person's name. Stories show the writer's display name, as on the blog.
- When an announcement ends or is taken down, it leaves the page and the feed, and its link says "This announcement isn't available". A news reader may keep the copy it already has.

#### Check the meeting schedule
**Who:** Anyone · **Where:** **Schedule** (`/schedule`) and the home page
1. The ticket at the top shows "First meeting", "Next meeting", "Meeting now" or "Last meeting", a countdown ("Today", "Tomorrow", "In 12 days", "Happening now"), the date, time and place, and **Add to calendar**.
2. "Term progress" shows how many of the term's meetings are done.
3. "All dates" lists every meeting by month ("Pitch challenge · 4:20–5:20 PM") with a **Done**, **Next**, **Now** or **Cancelled** pill. An extra meeting shows its title.
4. "Holidays & changes" lists everything that differs from the weekly schedule: no-meeting dates, cancelled meetings and extra meetings; **Read the FAQ** links to the FAQ.
5. The home page shows the compact term calendar ("Spring 2027 at a glance"): one column per month, a Done / Next / Upcoming legend, and "N of 18 meetings done".

**What happens:** Read-only. After the last meeting the ticket reads "That's a wrap for Spring 2027" (**See the schedule**).

**Rules & limits:**
- Meetings are Tuesdays, 4:20–5:20 PM Pacific, at BASIS Independent Bellevue, from January 5 to May 25, 2027.
- These public pages show the same meetings as the members' Meetings pages, so cancellations, changed times and extra meetings are here at once. A place other than the usual one is only shown to members ("Place shared with members").

#### Add club dates to your calendar
**Who:** Anyone · **Where:** **Add to calendar** on `/schedule` and the home page, or **Subscribe** on the members' **Calendar** page (`/calendar.ics`)
1. Click **Add to calendar**. Your browser downloads `civic-voices-calendar.ics` with every meeting of the term and every public event.
2. Open it with your calendar app, or subscribe to the full address of `/calendar.ics` in the app so later changes and cancellations reach your calendar.

**What happens:** Meetings appear as "Civic Voices club meeting" (special meetings use their own title), events as "Civic Voices: <title>". Cancelled ones become "Cancelled: …" and stop blocking your time.

**Rules & limits:**
- The feed has titles, times, public places and a link. It never contains members-only events, classes, agendas, minutes, reasons or any member details.
- `/calendar.ics?date=YYYY-MM-DD` returns one meeting; a date without a meeting answers "No meeting on that date."

#### Read the public blog
**Who:** Anyone · **Where:** **Blog** (`/blog`, `/blog/[slug]`)
1. `/blog` opens with the newest post as a large feature, then "More stories".
2. Filter with the topic chips (**All posts** plus one chip per topic, each with a count). An unknown topic shows "We couldn't find that topic" with **See all posts**.
3. Move between pages with **Previous** and **Next** (10 posts on page 1, 9 per page after that).
4. Open a post: title, summary, "By <display name> · date · N min read", the post, then "More from the club". Topic chips filter the list; **All posts** goes back.
5. **Copy link** copies the post's address ("Link copied.").

**What happens:** Read-only. Signed-in readers also see **Report** under each post (see "Report a post, log or review").

**Rules & limits:**
- Only published posts appear, under the writer's display name only. There are no comments.
- **Write a post** appears only for accounts that can write blog drafts. Signed-out visitors see **Member sign in** in the "Every post is read with care before it's published" band, which returns them to Blog Studio after signing in.

#### Follow the blog by RSS
**Who:** Anyone · **Where:** **RSS feed** on `/blog` (`/blog/feed.xml`)
1. Click **RSS feed**, or paste the full address of `/blog/feed.xml` into a feed reader.

**What happens:** The feed lists the 20 newest published posts: title, link, date, display name, summary and topics. A post that is unpublished or hidden drops out of the feed the next time it's read.

**Rules & limits:** Feed readers may cache it for up to five minutes.

#### Find out how to join
**Who:** Anyone (joining is for students in grades 6–11 at BASIS Independent Bellevue) · **Where:** **Join** (`/join`)
1. Read "Who can join" and "Three steps to join": talk to Ms. Liu (**Email Ms. Liu**), get your invite code (it looks like `CIVIC-XXXX-XXXX`), then create your account (**Go to sign-up**).
2. Have a code? Type it into **Invite code** in the "Have a code?" box and click **Continue**, or click **I have a code** at the top of the page.

**What happens:** `/signup` opens with your code already filled in.

**Rules & limits:**
- Joining is invite-only; there is no public sign-up. Invite links (`/signup?code=…`) and the QR code on a printed invite card also fill the code in.
- When the advisor pauses sign-ups, `/join` shows "New sign-ups are paused right now" and the code box is disabled.
- Parents and guardians: the "For parents & guardians" box links to the **Privacy notice**, the **Community guidelines** and **Email Ms. Liu**.

#### Open a members-only page while signed out
**Who:** Signed-out visitors · **Where:** any members address, e.g. `/hub`, `/learn`, `/u/maya_r`
1. Open the link.

**What happens:** You're sent to `/login?next=<that page>` ("Welcome back"). After you sign in, you land on the page you asked for.

**Rules & limits:** Members-only areas are `/hub`, `/search`, `/announcements`, `/classes`, `/learn`, `/practice`, `/live`, `/speech`, `/writing`, `/forum`, `/qa`, `/resources`, `/meetings`, `/volunteer`, `/feedback`, `/studio`, `/u`, `/admin` and `/change-password`.

### Your account

Accounts use a username and password: no email, phone number or photo. Sign-up needs an invite code.

#### Create your account
**Who:** Anyone with an invite code · **Where:** `/signup` ("Create your account"), or an invite link or QR code
1. "01 — Your invite": **Invite code**. It's already filled in if you came from a link, a QR code or `/join`.
2. "02 — About you":
   - **Display name**: what other members see. Tip on the page: first name + last initial, e.g. "Maya R.".
   - **Username**: e.g. `maya_r`. You sign in with it and others see it as @maya_r.
   - **Password**: use the eye button to show or hide it.
   - **Pick your avatar** (optional): opens the animal and color picker; the default is a fox on teal.
3. "03 — A quick safety check":
   - **Grade**: **Choose your grade…**, then **Grade 6** to **Grade 12**, or **Adult / alumni**.
   - **Are you 13 or older?**: **Yes, I'm 13 or older** or **No, I'm 12 or younger**. Hidden when you pick **Adult / alumni**.
   - Tick "I'll follow the community guidelines and have read the privacy notice." (both links open in a new tab).
4. Click **Join Civic Voices** ("Creating your account…").

**What happens:**
- Your role comes from the invite: Member, Student Leader, Alumni or Guest. An invite never creates an admin.
- You're signed in and land on `/hub?welcome=1`, which opens the welcome tour. If automatic sign-in fails, you go to `/login` with "Your account is ready — sign in to get started."
- Everyone except guests gets the **Welcome Aboard** badge. The advisor gets a "… joined Civic Voices" notification.

**Rules & limits:**
- Invite code: required, up to 40 characters. Case, spaces and dashes are fixed for you (`civic 7kq2 m9xp` works). Problems: "We couldn't find that invite code…", "…is no longer active…", "…has expired…", "…has already been used…".
- Display name: 2–40 characters (extra spaces are collapsed), at least one letter, and no email address, phone number (7+ digits) or link. A word and personal-info filter also checks it.
- Username: 3–20 characters, letters, numbers and underscores only. What you type is turned into lowercase. Reserved names (e.g. admin, advisor, leader, moderator, staff, support, system) are refused ("That username is reserved"). Taken: "That username is taken. Try adding a number or an underscore." You can't change it later yourself.
- Password: 8–100 characters.
- Students must answer the age question ("Let us know if you're 13 or older."); the agreement box is required ("Please agree to the community guidelines.").
- Abuse limits (per network): after 20 invite codes that don't work within an hour ("Too many invite codes didn't work from this network…"), or 60 new accounts within an hour, sign-up pauses and the message says how many minutes to wait. Mistakes in other fields never count.
- Already signed in? `/signup` sends you to `/hub`. Sign-ups paused: "Sign-ups are paused" with **Sign in instead** and **Back to the club site**.

#### Understand what under-13 sign-up means
**Who:** Students who choose **No, I'm 12 or younger** · **Where:** the whole members area
1. Sign up as usual. Your account starts as "Waiting for a parent or guardian" (shown under Settings → account card).
2. A parent or guardian gives Ms. Liu permission in writing: an email or a signed note (the hub card shows her address).
3. When she confirms, you get the notification "You're all set to post!".

**What happens:** Until then, every members page shows "Posting unlocks after your advisor confirms parent permission." and My Hub shows the "Almost ready to post" card listing what works now and what unlocks later.

**Rules & limits:**
- You can already read everything, take lessons, quizzes and challenges, join live quizzes, use the speech timer and topics, and earn XP and badges.
- Locked until confirmed: posting in the forum and Q&A, turning in class work, blog drafts, site feedback, saving speech logs, and inviting or giving speech feedback. The **Feedback** and **Blog Studio** links are hidden from the sidebar.

#### Take the welcome tour
**Who:** New accounts · **Where:** `/hub?welcome=1`, right after sign-up
1. Step 1, "Welcome to Civic Voices, <name>!": the four areas (Classes & courses, Community, Meetings & events, Your calendar; guests see what is open to them) and a link to the user guide. Click **Next**.
2. Step 2, "Safe and kind, together": the safety promises (plus the posting note for under-13 members) and a link to the community guidelines. Click **Next**, or **Back**.
3. Step 3, "Make it yours": **Choose my avatar** (opens Settings at the avatar picker) or **Maybe later**.
4. Close with **Go to my hub**, the close button or Esc.

**What happens:** The tour shows once; the `welcome` flag is removed from the address, so a refresh won't repeat it.

**Rules & limits:** Your first daily check-in reward is still granted, just without the usual toast.

#### Sign in
**Who:** Every role · **Where:** **Member sign in** (`/login`, "Welcome back")
1. Enter **Username** and **Password** (the eye button shows or hides it).
2. Click **Sign in** ("Signing in…").

**What happens:** You land on `/hub`, or on the page you were trying to open. If the advisor reset your password, you go to `/change-password` first.

**Rules & limits:**
- Usernames aren't case-sensitive; passwords are.
- Wrong username or password: "That username and password don't match. Check for typos and try again." Your username stays filled in.
- Throttling counts failures only: 10 failed tries for one username from one network within 10 minutes, or 50 failed tries from one network, blocks further tries for the rest of that window ("Too many failed sign-in attempts. Please wait N minutes and try again."). After 5 failures a username also gets a short, growing delay (up to 3 seconds). A successful sign-in clears that username's failures on your network.
- Paused account: "This account is paused. Please talk to the club advisor."
- Forgot your password? "Ask the club advisor to reset it — we never use email."

#### Sign out
**Who:** Every role · **Where:** your avatar at the top right (screen readers: "Account menu for <name>"), or your name card at the bottom of the sidebar
1. Open the menu and click **Sign out**.

**What happens:** You're signed out and taken to the public home page (`/`).

#### Change your password
**Who:** Every role · **Where:** Settings → **Password** → **Change password** (`/change-password`, "Change your password")
1. Fill in **Current password**, **New password** and **Type it again**.
2. Click **Save new password** ("Saving…").

**What happens:** My Hub opens with "Your password was updated". You stay signed in on this device; every other device is signed out.

**Rules & limits:**
- New password: 8–100 characters, different from the current one; both new fields must match.
- Wrong current password: "That isn't your current password."
- 10 attempts per 15 minutes ("Too many attempts. Please wait N minutes and try again.").

#### Choose a new password after the advisor resets it
**Who:** Anyone whose password the advisor reset · **Where:** `/change-password` ("One more step")
1. Sign in with the temporary password the advisor gave you in person.
2. On "Choose a new password", enter it as **Temporary password**, then **New password** and **Type it again**.
3. Click **Save new password**.

**What happens:** You land on My Hub with "Your password was updated". The temporary password stops working.

**Rules & limits:** Until you finish, every members page sends you back here. Not your account? Use **Sign out** at the bottom of the card.

### Home

My Hub is each member's home base: what's next, private progress, notifications and shortcuts. Everything here is private to you unless it says otherwise. Every role has a hub; leaders and admins get the same hub plus **Admin console**, guests get it without rewards, and consent-pending members see a note about posting.

#### Find your way around the members area
**Who:** Every signed-in role · **Where:** every members page
1. Sidebar groups: Home (**My Hub**, **Calendar**, **Announcements**, **Achievements**, **Feedback**), Learn (**Classes**, **Courses**, **Practice**, **Speech Studio**, **Writing Lab**, **Live Quiz**), Community (**Forum**, **Q&A**, **Resources**, **Blog Studio**) and Club (**Meetings**, **Events**, **Volunteer**). Leaders and admins also get **Admin console** under "Leaders".
2. A number next to **Announcements** counts the ones you haven't read.
3. Collapse or expand the sidebar with the button at the top left (screen readers: "Toggle Sidebar") or Ctrl+B / Cmd+B. On a phone, on most tablets and in a window under 1152 pixels, the same button slides the menu in.
4. The top bar shows where you are (e.g. "Learn / Courses"), **Search**, your level, **Feedback**, the bell and your avatar. The avatar menu has **My profile**, **Settings**, **Help** and **Appearance**.
5. Under the top bar: the site banner, when the advisor shows one (with **Details** when it links somewhere), and, for consent-pending members, the posting banner.

**Rules & limits:** Hidden when you can't use them: **Blog Studio** for guests and consent-pending members, **Feedback** for consent-pending members, the level pill for guests.

#### Read your hub
**Who:** Every signed-in role · **Where:** Home → **My Hub** (`/hub`)
1. The greeting uses the time of day in club time ("Good morning", "Good afternoon", "Good evening", or "Hello" late at night) and your first name (guests and the advisor see their full display name).
2. **Happening now** appears at the top while a class, meeting or event you can attend is in progress, with a button that opens it.
3. "Next club meeting" is next to **Your week**: your classes, due dates, meetings and events of the next seven days (**Calendar** opens the full view).
4. "Announcements" shows up to three that are unread, pinned or waiting for your confirmation.
5. Below that, the main column has things to continue and the side column has "Your progress" (level, XP to the next level, weekly streak, badges and the next badge goal) and what's new. See "Use the hub widgets".
6. "Everything in the club" at the bottom links to every space.

**Rules & limits:**
- Guests see "You're exploring as a guest" instead of "Your progress".
- The weekly streak is forgiving: one quiet week doesn't break it; it resets after two or more weeks without earning anything.
- `/hub?denied=1` (after opening a staff-only page) shows the toast "You don't have access to that page".

#### Search the whole site
**Who:** Every signed-in role · **Where:** **Search** in the top bar, or Ctrl+K (⌘ K on a Mac) on any members or admin page
1. Press the shortcut or click **Search**. Before you type, you see quick actions (such as **Ask a question**) and every page you can open. Typing an action's name finds it, too.
2. Type at least two letters. Results appear as you type, grouped by kind: courses and lessons, your classes, announcements, events, resources, quizzes, Q&A, forum, blog, meetings, volunteering and help.
3. Use the arrow keys and Enter, or click a result. **See all results for “…”** opens the results page (`/search`), where you can filter by kind and select **Show more**.

**Rules & limits:** Every word you type must match. You only find what you may open: never drafts, other people's class work, or posts waiting for approval. Searches aren't saved.

#### Use the calendar
**Who:** Every signed-in role · **Where:** Home → **Calendar** (`/hub/calendar`)
1. Read the month, or switch to **List**. Phones always show the list. **Today** and the arrows change the month.
2. Filter with **Everything**, **Classes**, **Meetings**, **Events** or **Due dates**.
3. Select an item to open it. A tag shows where you stand, for example "Going", "Signed up", "To do" or "Turned in". Cancelled items stay visible, crossed out.
4. "Add club dates to your own calendar" has **Subscribe** and **Copy link** for the public feed.

**Rules & limits:** You see club meetings, published events, and only your own classes and assignments. Classes and due dates aren't in the public feed.

#### Get help
**Who:** Every signed-in role · **Where:** avatar menu → **Help** (`/hub/help`)
1. Type a few words where it says "What do you want to do?", or open a question. **Step by step** under each answer opens the task in the user guide (`/guide`). Leaders and the advisor also see topics about their tools.
2. The card "Step by step, with pictures" opens the user guide, and "Still stuck?" links to Q&A and **Send feedback**.
3. **How to use this page** at the bottom of every page opens the part of the user guide that explains it.

#### When something doesn't go through
**Who:** Everyone signed in · **Where:** any form or button
1. "That didn't go through. Check your connection, then try again.": what you typed is still there. Check the Wi-Fi, then press the button again.
2. "You're signed out. Sign in again in another tab, then try again. What you typed is still here.": do that with your own account, come back to this tab and press the button again.
3. "The site was updated while this page was open. Copy anything you want to keep, then reload the page.": the page works again after that.

**Rules & limits:** Class work, Writing Lab drafts and lesson notes save by themselves and say so when they can't. If you leave any other form with longer text that isn't saved, the page asks first: **Leave without saving?** **Keep editing** takes you back.

#### Collect the daily check-in reward
**Who:** Member, Alumni, Leader, Admin, consent-pending included (Guest: no rewards) · **Where:** `/hub`
1. Open My Hub. Nothing to click.

**What happens:** The first hub visit of each club day (Pacific time) gives +5 XP and the toast "Thanks for checking in today!". It also keeps your weekly streak going. If you level up, you see "You reached level N!".

**Rules & limits:** Once per club day; the reward can't be repeated by refreshing.

#### Use the "Next club meeting" card
**Who:** Member, Alumni, Leader, Admin (Guest: read-only) · **Where:** `/hub` → "Next club meeting"
1. Read the date, time, place and pills: a countdown ("Today at 4:20 PM", "Tomorrow", "In 6 days", "Happening now"), "First meeting of the term", "Special meeting" or "Check-in open". Cancelled club days are listed ("No meeting on … — cancelled.").
2. Answer "Will you be there?" with **Going**, **Maybe** or **Can't make it**.
3. While check-in is open, click **Check in now** (opens `/meetings/check-in`). On the day of the meeting the button appears by itself, within about 20 seconds.
4. **Meeting details** opens the meeting's page.

**What happens:** Only a count is shared ("3 members are going"), never names. After you check in, the card reads "You're checked in — thanks for coming!". RSVP, check-in and their rewards are explained in the Meetings section.

**Rules & limits:** Guests see "Guests can follow the schedule — RSVPs are for club members." After the last meeting the card reads "That's a wrap for this term".

#### Use the hub widgets
**Who:** Depends on the widget (below) · **Where:** `/hub`, under the announcements
1. Main column:
   - "Your classes" (class members and teachers): the next session, work that is due soon or missing, and returned work; **All classes**.
   - "Coming up" (everyone): up to three events, the ones you signed up for first; **All events**.
   - "Pick up where you left off" / "Your next chapter" (everyone): the next lesson with **Continue** or **Start learning**; **All courses**.
   - "On your desk" (when you have something to write or read): your latest draft with its word goal, new feedback, and drafts
     looking for a reader; **My desk**.
   - "Daily challenge" (everyone): **Today's challenge** or **Review my answers**; **Quiz library**.
   - "Questions you could help with" (can post): up to 3 unanswered Q&A questions, each with **Answer**; **All unanswered**.
   - "Recent discussions" (everyone): the newest forum threads; **Open the forum**.
2. Side column:
   - "Your attendance" (members, not guests): meetings attended so far. Appears after the first meeting has been held.
   - "Your voice is growing" (everyone): speeches practiced, feedback received, review requests waiting for you.
   - "Your blog posts" (blog writers with a draft or a post in review): **Continue writing**, **Read the note** or **Open it**. Otherwise "Fresh from the blog" shows the newest post.
   - "Your service hours" (members, not guests): approved hours, entries waiting for review, the next hours badge; **Log hours**, **Service record**.
   - "Fresh in the library" (everyone): the newest resources; **Library**.
   - "Notifications": your three newest; **See all**.

**What happens:** Widgets show only your own progress (plus published club content) and hide themselves when they have nothing useful to show.

#### Check your level and streak from the top bar
**Who:** Member, Alumni, Leader, Admin (Guest: hidden) · **Where:** the level pill in the top bar
1. Click the level pill.

**What happens:** A panel shows "Level N", total XP, the XP left to the next level, "Weekly streak" ("N wk" or "Start one!") and **Badges & achievements**.

#### View your achievements
**Who:** Every signed-in role (Guest: no summary or XP history) · **Where:** Home → **Achievements** (`/hub/achievements`)
1. Summary card: your level, total XP, progress bar, badges and streak.
2. "Badge collection": every badge you can earn today, grouped as Milestones, Learning, Community and Club life. Earned badges show "Earned <date>"; locked ones explain how to earn them, with a progress bar for level and streak badges.
3. "How levels work": levels 1–10 (further once you get close) with the XP each starts at, "You are here", "Reached" or "N XP to go".
4. "Ways to earn XP": everything that gives points, in groups, with live amounts. Appendix A has the same list.
5. "Your XP history" ("Only you and Ms. Liu can see this."): every award grouped by day ("Today", "Yesterday", dates) with the reason, time and XP.

**Rules & limits:**
- Level n starts at 50 × n × (n − 1) XP (level 2 at 100, level 3 at 300, level 5 at 1,000). Levels 5, 10 and 20 each earn a badge; so do 4- and 12-week streaks.
- Daily limits cap most rewards. Nothing is ever taken away.
- History shows your most recent activity ("Showing your most recent activity." when older entries are cut off).
- Guests see "Here's what members can earn" and no XP history.

#### Use the notification bell
**Who:** Every signed-in role · **Where:** the bell in the top bar
1. The number on the bell is your unread count ("99+" above 99). Click the bell.
2. Click a notification to open what it's about; it's marked read.
3. **Mark all as read** (shown when something is unread), or **See all** for the full page.

**What happens:** The menu shows your 12 newest notifications; with none, "You're all caught up". The number on the bell, the site banner, your level and the menu of your role stay up to date without a reload: they are checked on every new page, when you come back to the tab, and once a minute, but never while you have text on the page that isn't saved.

**Rules & limits:** All alerts are in-app; the site never sends email. You can't delete notifications.

#### Manage all your notifications
**Who:** Every signed-in role · **Where:** **See all** (`/hub/notifications`)
1. Switch between **All** and **Unread** (with its count).
2. Click a notification to open it, or use its check button (tooltip "Mark as read") to mark it read in place.
3. **Mark all as read** clears everything at once.
4. **Show older notifications** loads the next 25; **Back to newest** returns.

**What happens:** Notifications are grouped by club day, newest first. Empty states: "No notifications yet" (**Back to My Hub**) or "You're all caught up" (**See all notifications**).

#### Change your display name and avatar
**Who:** Every signed-in role · **Where:** your avatar menu → **Settings** (`/hub/settings`) → **Profile**
1. Edit **Display name**.
2. Under **Avatar**, pick a color (Teal, Coral, Sun, Leaf, Sky, Grape, Berry, Ink) and an animal from "Pick your animal" (42 animals). The preview updates as you choose.
3. Click **Save profile**, or **Undo** to drop your changes ("You have unsaved changes." while editing). Leaving the page without saving asks first.

**What happens:** "Your profile is saved." Your new name and avatar show everywhere at once. Name changes are recorded in the advisor's audit log; avatar changes are not.

**Rules & limits:**
- Same name rules as sign-up: 2–40 characters, at least one letter, no email, phone number or link, filtered for swear words and personal info.
- There are no photo uploads, only emoji avatars.
- 10 saves per 10 minutes ("You've saved a lot of changes in a row — try again in Ns.").
- If your grade is wrong, ask Ms. Liu (shown on the account card). Nobody can change a username.

#### Choose whether you appear on leaderboards
**Who:** Member, Alumni, Leader, Admin (Guest: can't opt in) · **Where:** Settings → **Privacy**
1. Turn **Show me on club leaderboards** on or off. It saves immediately.

**What happens:** When on, the Live Quiz podium shows your display name, username and points if you're one of the three best players in the room. Your level and XP history always stay private.

**Rules & limits:**
- Off by default. 20 switches per 10 minutes.
- If the advisor has paused leaderboards: "Leaderboards are paused for the whole club right now — your choice applies when they're back."
- Guests see the switch disabled: "Guests don't appear on leaderboards…".

#### Change the look of the site
**Who:** Every signed-in role · **Where:** Settings → **Appearance**, or avatar menu → **Appearance**
1. Choose **Light**, **Dark** or **System** (follows your device).

**What happens:** The theme changes at once and is remembered in this browser.

#### Check your account details
**Who:** Every signed-in role · **Where:** Settings, the account card on the right
1. Read Username, Role, Grade, "Parent permission" (students only: "Not needed", "Waiting for a parent or guardian" or "Confirmed") and "Member since". **View my profile** opens your profile.
2. "Your privacy" summarizes what's shared, with links to the **Privacy notice** and **Community guidelines**.

**Rules & limits:** "Is your grade wrong? Ask Ms. Liu to correct it. Your username always stays the same." To delete an account, ask the advisor; it removes everything in it.

#### View your profile and other members' profiles
**Who:** Every signed-in role · **Where:** avatar menu → **My profile**, or click anyone's name chip (`/u/[username]`)
1. Everyone who's signed in sees: avatar, display name, @username, role badge, grade, "Joined <month year>" and "Badges" with earn dates.
2. On your own profile you also see "This is how members see your profile…", **Edit profile**, a "Progress" card ("Only you and Ms. Liu can see this": level bar, streak, recent XP, **Full XP history**) and "Meeting attendance" ("Only you and the club team can see this").

**What happens:** Read-only.

**Rules & limits:**
- Other members, including student leaders, never see your level, XP, streak, history or attendance.
- The advisor sees level, XP, streak and attendance, labeled "Advisor view — private to this member and admins", and has
  **Manage member**. Recent XP and the history are only for the member, because quiz scores could be read from them.
- Paused members' profiles show "We couldn't find that member" to everyone but admins. Emails are never shown.

#### Report a post, log or review
**Who:** Every signed-in role, guests and consent-pending included · **Where:** the **Report** button on what other people wrote (blog posts, speech logs and reviews, forum and Q&A items)
1. Click **Report**. The dialog is titled "Report this <post / speech log / feedback>".
2. Choose a reason under "What's wrong?": **Unkind or bullying**, **Unsafe or worrying**, **Shares personal information**, **Spam or off-topic** or **Something else**.
3. Optionally add **Details (optional)** (up to 500 characters; leave out personal information).
4. Click **Send report**, or **Cancel**.

**What happens:** "Thanks for speaking up. A moderator will take a look." Reports are confidential: student leaders never see who reported.

**Rules & limits:** 10 reports per hour. Reporting the same item twice keeps one open report. To report a problem with the site itself, use **Feedback** instead.

### Feedback (member side)

Tell the club team about bugs, ideas and content mistakes. Each item is a private conversation between you, the advisor and the AI dev assistant. It isn't a direct message and other members never see it. Members, alumni, leaders, admins and guests can all send feedback; consent-pending members can't until a parent's permission is confirmed.

#### Send feedback from any page
**Who:** Member, Alumni, Leader, Admin, Guest (consent-pending: not until confirmed) · **Where:** **Feedback** in the top bar (icon only on phones; screen readers: "Send feedback")
1. In "Send feedback", choose "What is it about?": **Something's broken** (selected by default), **An idea**, **Content fix** or **Something else**.
2. Write **Tell us more**. Steps to repeat a problem help most.
3. Optionally add **Short summary (optional)**.
4. Leave **Attach page and device details** ticked (the default) or untick it. The line below shows exactly what is attached, e.g. "Page /learn · screen 1280×900 · light mode · browser type".
5. Click **Send feedback** ("Sending…"), or **Cancel**.

**What happens:** "Thank you!" with your number (e.g. "#12"). **View conversation** opens it; **Close** returns you to the page. The advisor is notified.

**Rules & limits:**
- Message 10–4,000 characters ("Tell us a little more (at least 10 characters)."); summary up to 120. With no summary, the first line of your message becomes the title.
- The page address never includes anything after "?" or "#". Profile pages are recorded as `/u/[username]`, and nothing is attached when you're on a Feedback page.
- 6 new items per hour ("Please take a short break and try again in Ns.").
- Don't include personal details. To report a post, use its **Report** button instead. If it's about a person, talk to Ms. Liu.

#### Send feedback from the full page
**Who:** Same as above · **Where:** **Feedback** (`/feedback`) → **New feedback** (`/feedback/new`)
1. Fill in the same form; **Cancel** returns to your list.
2. Click **Send feedback**.

**What happens:** You go straight to the new conversation. A link such as `/feedback/new?from=/learn&kind=idea` preselects the page and the kind.

#### Track your feedback
**Who:** Every signed-in role · **Where:** Home → **Feedback** (`/feedback`, "Help shape Civic Voices")
1. Switch between **My feedback** and **What's new**.
2. Each card shows "#N · kind · time", the title, a status, "Team replied" when the team has answered, and the reply count. Click a card to open it.
3. "How feedback works" on the right explains the three steps.

**Rules & limits:** 10 items per page (**Previous** / **Next**). Consent-pending members see "You can send feedback once the club advisor confirms your parent's permission…" and no **New feedback** button.

#### Follow a conversation and add a follow-up
**Who:** The item's author (consent-pending members can read but not follow up) · **Where:** `/feedback/[number]`
1. Read the thread, oldest first. Your messages say "You"; team replies show the team member's name and a "Club team" pill; AI replies say "AI dev assistant" with an "AI" pill. Status changes appear as "Marked as <status> by <name>".
2. Under "Add to the conversation", write in **Add a follow-up** and click **Send**.
3. On the right: "Where it's at" (progress steps), "It shipped!" (links to updates that came from your item) and "What you shared" (sent time, page, screen, theme, motion, browser, or "No page or device details were attached.").

**What happens:** "Sent. The team will see your follow-up." The advisor is notified. When the team replies or changes the status, you get a notification ("The club team replied to your feedback", "The AI dev assistant replied to your feedback", "Your feedback is now "Planned"", "Your feedback is marked Done — thank you!").

**Rules & limits:**
- Statuses: New → Seen → Planned → In progress → Done, or Closed ("not planned right now"). The first visible team reply marks a new item Seen.
- Follow-ups: up to 4,000 characters, 20 per hour. You can follow up on any status, including Closed.
- You never see the team's internal notes or replies the advisor hid.
- Anyone else who opens your number sees "This feedback isn't available" (**Back to my feedback**).

#### See what changed ("You said, we did")
**Who:** Every signed-in role · **Where:** **What's new** (`/feedback/updates`)
1. Scroll the posts. Each has a kind (New, Improved or Fixed), a date, the title and text.
2. Look at the footer: "Inspired by …" counts the feedback behind it; "Including yours — #N. Thank you!" appears only to you and links to your item. "Drafted by the AI dev assistant, reviewed by the club team" marks AI-written posts.

**What happens:** When an update linked to your item is published, you get "Something you suggested just shipped!".

**Rules & limits:** 8 posts per page. Empty: "The first update is on its way" (**Share an idea**).

#### Delete your feedback
**Who:** Advisor / Admin only (members: ask the advisor) · **Where:** the advisor's feedback inbox
1. Ask the advisor. Only an admin can delete an item (spam, duplicates or a family's deletion request).

**What happens:** Deleting removes the message and the whole conversation for everyone.

#### Know who reads your feedback
**Who:** Everyone who sends feedback · **Where:** the "Private." note in the form, `/feedback` and `/privacy`
1. Read the "Private." note before sending.

**Rules & limits:**
- Only you, the club advisor (every admin) and the AI dev assistant can read an item. Student leaders can't.
- The AI assistant sees your message, the attached details and your role. It's never given your name or username; you appear to it as a code like `member-1a2b3c`. Everything it writes is labeled AI, and the advisor can hide its replies.
- Every team action is recorded in the audit log.

### Classes

A class has teachers, live sessions (online, in person or both), materials, and assignments with due dates. The teachers are Student Leaders or the Advisor; how they run a class is in Part 3. **Courses** are something else: lessons you take on your own, whenever you like.

- Members, Alumni and Student Leaders can join classes. The Advisor runs every class, so there is nothing for them to join.
- *Guests* can read what an open class is about, but can't join. Their page says "Classes are for club members".
- *Members waiting for parent consent* can join, read everything and attend sessions. They can't write or turn in work: assignments say "You can't turn in work yet" until the Advisor confirms a parent's permission.

#### Find your classes
**Who:** Member, Alumni, Leader (Guest: open classes only) · **Where:** Learn → **Classes** (`/classes`)
1. A session that is on, or about to start, is at the top, marked **Live now** or **Starting soon**.
2. "Your classes" has a card for each class with its teachers, the next session, "N to do" and "N returned". Click a card to open the class.
3. "To do" lists what you can still turn in: missing work first, then by due date. "Returned to you" has work that came back in the last two weeks, with your score.
4. "Open classes" are the ones any member can join. "Past classes" have ended, but you can still look back at them.

**What happens:** Sessions and due dates are also in your **Calendar**. **My Hub** shows your next session, work that is missing or due in the next 7 days, and what came back.

**Rules & limits:** Classes you lead are under "Classes you teach". **Manage** opens the teacher console; **Student view** shows what your students see.

#### Join a class
**Who:** Member, Alumni, Leader (also Waiting for parent) · **Where:** **Classes** → "Have a class code?" or "Open classes"; also **Join with a code** (`/classes/join`)
1. With a code: type the six letters and numbers from your teacher under **Class code** and click **Continue**. Scanning your teacher's QR code does this step for you.
2. Without a code: click a class under "Open classes" to read "About this class".
3. Check that it's the right class: you see its title, teachers, schedule and size. If a code opened the wrong one, click **Enter another code**.
4. Click **Join this class**.

**What happens:** The class opens with a message that starts "You're in!" Your teachers and classmates can see that you joined.

**Rules & limits:**
- "That code doesn't match a class you can join. Check it with your teacher and try again.": the code is mistyped, or the class isn't taking new students. After 10 wrong codes in 10 minutes you have to wait.
- A full class says "This class is full. Ask the teacher if a spot opens up."
- "We can't find that class": the link is wrong, or the class is only for people in it. Ask its teacher for a code.
- A teacher can also add you. You then get the notification "You're in <class>".

#### Find your way around a class
**Who:** Everyone in the class · **Where:** **Classes** → a class (`/classes/[classId]`)
1. **Overview**: the next session, your to-dos, "Class updates" from your teachers, "Your progress" and "About this class".
2. **Sessions**: "Coming up" and "Past sessions".
3. **Assignments**: "To do", "Turned in", "Returned" and "Not turned in". The number on the tab is how many you can still turn in; it's highlighted when one is missing.
4. **Materials**: handouts, courses, lessons, quizzes and library resources open on this site. Links to other sites show the site's name and open in a new tab. "Not available" means the link is broken: tell your teacher.
5. **People** and **Grades**: see "See your classmates and your grades" below.

**What happens:** You get a notification when a teacher posts an update or an assignment, changes a due date, moves or cancels a session, or returns your work.

**Rules & limits:** You can't reply to class updates. Ask in class or in **Q&A**.

#### Attend a live session
**Who:** Everyone in the class · **Where:** the class → **Sessions** → a session
1. Before class, read "The plan" and the "Materials".
2. Online: click **Join class**. It opens your teacher's meeting room in a new tab. The button works from 15 minutes before the start until the end, and is then on every page of the class. In the last 24 hours before class, the page says when the room opens.
3. In person: the page shows the place.
4. Afterwards, "Recap" says what happened, if your teacher wrote one. "Your attendance" shows **Present**, **Late**, **Excused** or **Absent** once your teacher has marked it.

**What happens:** Being marked present or late earns 25 XP per session (up to 50 XP a day), and the first time also the **In Class** badge.

**Rules & limits:**
- Clicking **Join class** doesn't mark you present. Your teacher takes attendance.
- A cancelled session is marked **Cancelled**, with the reason if your teacher gave one.

#### Write your work
**Who:** Everyone in the class, except Waiting for parent · **Where:** the class → **Assignments** → an assignment
1. Read "Instructions". "Details" says when it's due, whether late work is accepted, and whether you can revise it.
2. Write under "Your work". **Preview** shows how it will look.
3. If your work is somewhere else, paste its address in **Link to your work**. It has to start with https://, and your teacher must be able to open it.
4. There is no save button. Next to "Your work" you see "Saving…", then "Saved at" and the time.

**What happens:** Your teacher can see that you've started, but not what you wrote.

**Rules & limits:**
- Up to 20,000 characters. You can't upload files; link to them instead.
- "Couldn't save. Retrying…": keep writing. It saves by itself when the connection is back.
- Text that isn't saved yet stays in that browser for 48 hours, and only your account gets it back. On a shared computer, wait for "Saved at" before you leave.
- "You're signed out": click **Sign in again**. You come back to the assignment and your text is saved.
- "There are two versions of your work": you also changed it in another tab or on another device. Saving is paused, and nothing is replaced until you choose. Click **Compare and choose**, then **Keep the text in this editor** or **Use the other version**. If you leave first, the text in this editor stays in that browser for 48 hours and you're asked again.
- Stuck? **Ask in Q&A** starts a question. Other members can read it, so don't paste your work.

#### Turn in your work, or take it back
**Who:** Everyone in the class, except Waiting for parent · **Where:** the assignment
1. Click **Turn in** and confirm with **Turn in**, or go back with **Keep working**. After the due date the question is "Turn it in late?" and the button **Turn in late**.
2. Spotted a mistake? Click **Take it back** and confirm with **Take it back**. Change your text, then turn it in again.

**What happens:** You see "Turned in!" and your teachers get a notification. Each assignment earns 20 XP the first time (up to 60 XP a day), and your very first one the **Turned In** badge. While you have work back, your teacher can't read or grade it.

**Rules & limits:**
- The due minute still counts: "Due 11:59 PM" means before midnight. Later work is marked **Turned in late**. When an assignment is closed, or past due and not taking late work, you see "This can't be turned in anymore".
- If you also changed the work somewhere else, nothing is turned in until you've checked or chosen the right version.
- You can't take work back once it's returned, once your teacher has started grading a revision, or when you couldn't turn it in again. After the due date, turning it in again marks it late. If the assignment doesn't take late work, the question names the last moment to turn it in again.

#### Read returned work and revise it
**Who:** Everyone in the class · **Where:** the notification "Returned: <assignment>", "Returned to you", or **Grades**
1. Open the assignment. Your score (or "Feedback only") is at the top, with your teacher's feedback below it.
2. To improve it, click **Revise and turn in again** and change your text. **Not now** closes the editor if you haven't changed anything.
3. Click **Turn in again** and confirm with **Turn in**.

**What happens:** Your score stays while you revise. Your teacher sees the new version when you turn it in; your score and feedback are then hidden until it's returned again.

**Rules & limits:**
- "Details" says "You can revise it after it's returned", also after the due date, or "One version only". Closed assignments can't be revised: text you hadn't turned in stays there as "Unfinished revision (not turned in)".
- Revising on-time work never marks it late, and doesn't earn XP again.
- "Updated feedback: <assignment>" means your teacher changed something they had already returned.

#### See your classmates and your grades
**Who:** Everyone in the class · **Where:** the class → **People** or **Grades**
1. **People** lists teachers and students. Click a name to open the profile.
2. **Grades** shows your average, the sessions you attended, and the status and score of every assignment.

**Rules & limits:** The average uses returned scores only, weighted by points. Excused sessions don't count. If something looks wrong, talk to your teacher; they can correct it.

#### Leave a class
**Who:** Everyone in the class · **Where:** the class → **Overview** → "About this class"
1. Click **Leave class** and confirm with **Leave class**. **Stay** cancels.

**What happens:** You no longer see its sessions, materials or online room. Your teachers keep your turned-in work and attendance, and you get them back if you return. The question says how: join again, use the code, or ask a teacher to add you.

**Rules & limits:** A class that has ended can't be left. It stays under "Past classes".

#### Know who can see what
**Who:** Everyone · **Where:** Classes

| What | Who can see it |
| --- | --- |
| Drafts, work you took back, and revisions you haven't turned in | Only you. Your teachers see that there is one, not what it says. |
| Turned-in work, scores, feedback and attendance | You, the teachers of that class and the Advisor. Never classmates. |
| Your name in the class, and its online room, place, plans, recaps, materials and updates | Everyone in the class |
| Title, summary, schedule, teachers and size of a class | Everyone signed in, if it's an open class; otherwise only people in it or with its code |

**Rules & limits:** A safety filter checks turned-in work for strong language and personal details. It doesn't block anything, but your teacher sees what it found.

### Courses

Short lessons on writing, speaking and civics. Each lesson ends with three knowledge checks, and finishing a course earns a certificate. Everyone who can sign in can learn, including guests and consent-pending members; guests don't earn XP or badges. Leaders and admins also edit courses (Part 3).

#### Browse the course library
**Who:** Every signed-in role · **Where:** Learn → **Courses** (`/learn`)
1. The header shows "Your private notebook · N of M lessons complete" and three tabs: **Courses** (the library), **My learning** (your progress and certificates) and **Notes** (everything you wrote next to lessons).
2. "Pick up where you left off" (or "Your next chapter" before your first lesson) shows the next lesson. Click **Continue** or **Start learning**. When every lesson is done, you see "Every chapter, explored." instead.
3. Under "Find your next idea", filter with **All courses**, **Write**, **Speak** or **Engage**.
4. Each card shows the topic, level, title, summary, number of lessons, minutes and a progress ring, with "Explore this course", "Keep going" or "Completed". Click a card to open the course.

**Rules & limits:** Only published courses appear. **Search** in the top bar also finds courses, lessons and your own notes. Leaders and admins see **Manage courses**.

#### Open a course
**Who:** Every signed-in role · **Where:** `/learn/[courseSlug]`
1. Read "What you’ll take with you". "Your lesson path" lists the lessons in order, with minutes and "Completed" on the ones you've done; click any lesson.
2. The side card shows "Your progress" (or "Course complete"), the number of lessons and the total time. Click **Start course**, **Continue course** or **Revisit a lesson**. Once you finish the course, **View your certificate** is below it.
3. Under "Go further", **Practice this topic** opens a quiz on the same topic (if there is one), and **Ask about this course** starts a Q&A question that links back to the course.
4. Open **Sources & further reading** for the references (links open in a new tab).

**Rules & limits:** You can open lessons in any order. Draft courses are invisible to members ("This chapter isn’t available"). Guests and consent-pending members don't see **Ask about this course**, because they can't post. Leaders and admins see **Edit course** and draft previews.

#### Read a lesson
**Who:** Every signed-in role · **Where:** `/learn/[courseSlug]/[lessonSlug]`
1. The header shows the lesson's number, "About N minutes, including the activity", **Jump to knowledge checks** and **Print lesson** (prints the reading only, without questions or notes).
2. Read the lesson and try its activity. The thin line at the top of the window shows how far you've read.
3. Use "On this page" to jump to a section. On a wide screen it stays next to the text and marks where you are; on a smaller one it's a fold-out above the text.
4. Around the checks are **Previous lesson** and **Next lesson**, **Practice this topic**, **Ask about this lesson**, every lesson "In this course" and **Back to the course**.

**Rules & limits:** Reading alone doesn't complete a lesson; answering the three checks does. Leaders and admins see **Edit lesson**.

#### Take notes in a lesson
**Who:** Every signed-in role · **Where:** "My notes" on every lesson page
1. Type in the box next to the text. On a smaller screen, click **Notes** at the bottom right first.
2. There's no save button. The note saves about a second after you stop typing, and when you leave the box or the lesson. Under the box you see "Saving…", then "Saved" with the date and time.
3. To remove the note, clear the text. All your notes are together in the **Notes** tab, on any device you sign in on.

**Rules & limits:**
- One note per lesson: plain text, up to 5,000 characters. A longer text isn't cut off, but it saves only once you shorten it ("Shorten it by N characters to save it").
- "Couldn't save, retrying…": keep the page open. The text stays in the box and saves when the connection is back.
- "Not saved: you're signed out." or "Not saved: this page was opened with another account.": your text stays in the box. Sign in with your own account in another tab, then come back to this page. On a shared computer, a note is never saved to someone else's account.
- "You also changed this note somewhere else" (another tab or device): choose **Keep the text above** or **Use the other version**.

#### Answer the lesson checks
**Who:** Every signed-in role (Guest: no rewards) · **Where:** the end of the lesson ("Check your understanding")
1. Choose one answer for each of the three questions and click **Complete lesson & see feedback**.
2. Read the feedback: "You’ve got it" or "An idea to take with you", your answer, "A helpful correction" if it was wrong, and an explanation.
3. Click **Next lesson** or **See your course progress**. After the last lesson it's **Back to the course**, or "Still to do: …" if you skipped one.

**What happens:** "Lesson complete. Nicely done." and how many answers you matched on your first try. The first completion earns 20 XP ("+20 XP for learning"); your very first lesson also earns the **First Steps** badge.

**Rules & limits:**
- Trying all three completes the lesson, even with wrong answers. It isn't a pass/fail test.
- No retries: your first answers stay saved. Open the lesson again to see them (**Your saved feedback** in the header). Revisiting changes nothing and doesn't earn XP again.
- Lessons earn up to 200 XP a day; any after that still count as completed. Up to 30 completions per 10 minutes ("Take a little reading break…").
- If a lesson is edited while you're reading it, you're asked to refresh the page before you answer. If it's edited after you finish, you keep your original questions and feedback ("This lesson has a newer edition…").
- On a shared computer, answers never count for someone else: if another person has signed in since you opened the lesson, you see "This page was opened with another account, so nothing was saved."

#### Finish a course and get your certificate
**Who:** Every signed-in role (Guest: no rewards) · **Where:** the last lesson you complete, then your certificate page (`/learn/[courseSlug]/certificate`)
1. Complete every lesson in the course, in any order.
2. Click **View your certificate** in the "Course complete" card. Later you find it on the course page and in **My learning**.

**What happens:** You earn 100 XP, plus the **Course Graduate** badge for your first course and **Lifelong Learner** for your third. The certificate shows your display name, the course, the date, and a certificate code with a QR code.

**Rules & limits:** Before you finish, the page says how many lessons are left ("N lessons to go"). You get the XP once. Lessons added later show as unfinished but don't take the certificate away. It keeps its title, date and code even if the course is renamed or hidden.

#### Print or share your certificate
**Who:** Everyone with a finished course · **Where:** your certificate page
1. Check the name. It's your display name; if you change it in **Settings**, the certificate changes too.
2. Click **Print or save as PDF**, then choose a printer or "Save as PDF" in the print window. It fits one landscape page, Letter or A4. Ms. Liu can sign a printed copy on the blank line.
3. To let someone check it, click **Copy check link** ("Check link copied.") and send the link. **View check page** shows what they'll see.

**Rules & limits:** Only you can open your certificate page, so share the printout, the PDF or the check link. The check link shows the course and the date, never your name. It stops working if your account is deleted.

#### Follow your progress in My learning
**Who:** Every signed-in role · **Where:** Courses → **My learning** (`/learn/progress`)
1. Read your totals: "Lessons", "Time", "Courses" and "Certificates". "Last 8 weeks" shows how many lessons you finished each week.
2. Under "Your courses", click "Continue with …" for the next lesson, or **Complete: view your certificate**.
3. "Certificates" lists the ones you've earned; "Recent notes" shows your three latest notes.

**Rules & limits:** "Time" adds up the planned length of the lessons you finished; the site doesn't measure how long you read. Weeks run Monday to Sunday.

#### Find, print or delete your notes
**Who:** Every signed-in role · **Where:** Courses → **Notes** (`/learn/notes`)
1. Notes are grouped by course. To find one, type at least two letters in **Search your notes** and click **Search**. It looks in your notes and in lesson and course titles.
2. Click **Open lesson** to change a note. **Show all** unfolds a long one.
3. Click **Print notes** to print the notes on the page, or save them as a PDF.
4. To delete one, click **Delete**, then **Delete note** under "Delete this note?".

**Rules & limits:** Deleting can't be undone. If leaders hide a lesson, its note moves to "Lessons being updated"; you can still read, print and delete it there.

#### Know who can see your learning
**Who:** Everyone · **Where:** Courses, My learning, Notes and certificates
1. Nothing to do: it's private from the start.

**Rules & limits:**
- Notes, answers, scores and certificates: only you. Leaders and the advisor have no page that shows them, and your notes never appear in anyone else's search.
- Progress: other members and student leaders can't see it. The advisor sees XP lines such as "Finished a lesson" on your profile and can download a report of how many lessons and courses each member has finished.
- Badges are on your profile, where other signed-in members can see them.
- Deleting your account also deletes your progress, notes and certificates.

### Practice

A library of quizzes plus a daily challenge. There's no timer and no public score; results are a private record. Every role can practice, consent-pending members included; guests practice without rewards. Leaders and admins also edit quizzes in the Quiz studio (covered elsewhere).

#### Find a quiz
**Who:** Every signed-in role · **Where:** Learn → **Practice** (`/practice`, "Little practice. Lasting confidence.")
1. Read your totals: "Practice runs", "Different quizzes" and "Daily challenges".
2. Type in the search box (placeholder "Search quizzes"; it matches titles) and/or pick a topic: **All topics**, **Civics**, **Community & service**, **Writing**, **Media literacy**, **Speaking**.
3. Click **Find quizzes**; **Clear filters** resets.
4. Each card shows the topic, title, description, question count and difficulty ("Getting started", "Building confidence" or "A little stretch"). Click one.

**Rules & limits:** **My history** opens your past runs. Leaders and admins also see **Quiz studio**.

#### Start a practice run
**Who:** Every signed-in role (Guest: no rewards) · **Where:** a quiz page (`/practice/[quizSlug]`)
1. Read "A little room to think": number of questions, no timer, private results.
2. Click **Start practice** ("Getting ready..."). **Back to the library** goes back.

**What happens:** A run opens at `/practice/attempt/<id>` with its own frozen copy of the questions, so later edits can't change it.

**Rules & limits:** If you already have an unfinished run of this quiz from today, **Start practice** reopens it. 20 starts per 10 minutes.

#### Answer the questions
**Who:** Every signed-in role · **Where:** your practice run ("Question N of M", "No timer. Take your time.")
1. Answer by question type:
   - Single choice: pick one option.
   - "Choose all that apply.": tick every correct option.
   - True/false: pick **True** or **False**.
   - Short answer: type in **Your answer** ("A few words is enough").
2. Click **Check my answer** ("Checking...").
3. Read the feedback: "Nice thinking!" or "Here is something useful to remember" with "Answer: …", the explanation and sometimes **Read the source** (new tab).
4. Click **Next question**, or **See my results** after the last one.

**Rules & limits:**
- Answers are final once checked ("That answer is already saved. Start a new practice run to try a different answer.").
- Answer in order. Empty answers are refused ("Choose or write an answer first.").
- Short answers: up to 300 characters. Capitalization, extra spaces and ending punctuation (. ! ?) don't matter; other accepted wordings count.
- "Choose all that apply" questions count as correct only when you tick exactly the right set.
- 150 answers per 10 minutes.

#### Leave and resume a run
**Who:** Every signed-in role · **Where:** any unfinished run
1. Close the tab or reload any time; your answers save after each question.
2. Come back the same club day with **Start practice** on the quiz page (or the run's address). You continue at the next unanswered question.

**Rules & limits:** On a later day, **Start practice** begins a fresh run. If a quiz is unpublished, unfinished runs can't continue ("This quiz is no longer available…").

#### See your results
**Who:** Every signed-in role · **Where:** the end of a run
1. "Practice makes progress." shows "Your result" (e.g. 7 / 10), "Practice XP earned" and "Today's challenge" ("Completed" or "Keep learning at your pace").
2. "What you learned" reviews every question: "Correct" or "Something to take with you", "Your answer:", "Answer:" when you missed it, the explanation and **Read the source**.
3. **Explore another quiz** or **See my progress** (My Hub).

**What happens:** Rewards for a finished run: 5–30 XP by score; a perfect score adds +10 XP. Badges: **Quiz Rookie** (first finished quiz) and **Perfect Score**.

**Rules & limits:**
- You can repeat a quiz with a new run. Each run pays once, within daily caps (finished quizzes 150 XP; perfect bonus 50 XP).
- Guests: "Guests are welcome to practice. XP and badges are reserved for members."

#### Take the daily challenge
**Who:** Every signed-in role (Guest: no bonus) · **Where:** **Today's challenge** on the hub or Practice (`/practice/daily`)
1. Read "Today's pick": title, description, "N questions · No timer · A once-a-day completion bonus".
2. Click **Take today's challenge** and answer as in any run.
3. Once done, the page says "You showed up for yourself today." with **Review my answers** and **More practice**.

**What happens:** Finishing it the same club day adds +15 XP on top of the normal quiz reward. Seven completed challenges earn **Challenge Accepted**.

**Rules & limits:**
- One challenge per club day (Pacific time). It's picked from the published quizzes on that day's first visit and stays fixed for the day.
- A challenge finished after its day still counts as practice, without the daily bonus ("This challenge is from an earlier club day…").
- If no quizzes are published: "Today's challenge is not ready" (**Explore courses**).

#### Review your practice history
**Who:** Every signed-in role · **Where:** **My history** (`/practice/history`, "Look how far you have come.")
1. Each finished run shows its title, date and time, "Daily challenge" or "Practice", "N / M correct" and the XP earned. Click one to review it.
2. Page with **Previous** / **Next** (20 per page). **Keep practicing** returns to the library.

**Rules & limits:** Only finished runs are listed. Your runs are private: nobody else can open them, not even staff ("This practice page is not available"). The advisor's profile view shows XP lines such as "Finished a quiz".

### Live Quiz (player)

A live, timed quiz played together during meetings, built from a published practice quiz. Leaders and admins can host (see the hosting section). Anyone signed in, guests and consent-pending members included, can join a room they don't host as a player. Guests play without rewards.

#### Join a room with the PIN
**Who:** Every signed-in role, guests and consent-pending included · **Where:** Learn → **Live Quiz** (`/live`)
1. In "Join your room", type the six digits from the host's screen into **Room PIN** (include leading zeros).
2. Click **Join the quiz** ("Finding your room…").

**What happens:** "Room confirmed. Opening your seat…" and the room opens at `/live/<id>`. A link such as `/live?pin=012345` fills the PIN in for you.

**Rules & limits:**
- New players can only join while the room is in its lobby ("This lobby is closed. Existing players can reconnect…").
- Up to 100 players per room. 12 PIN tries per minute.
- Wrong PIN: "That PIN wasn't found. Check the six digits with your host."
- Leaders and admins see **Host a quiz**. A host never plays in their own room; entering your own room's PIN opens the host view.

#### Wait in the lobby
**Who:** Players · **Where:** the room, before the start
1. Stay on the page: "You're in. Find your thinking space." and "N players have joined".
2. Optional: **Fullscreen** (Esc or **Exit fullscreen** to leave).
3. The privacy line links to **Settings** (new tab) if you want to change your leaderboard choice before the end.

**What happens:** The first question appears by itself when the host starts.

#### Answer under the timer
**Who:** Players · **Where:** the room during a question ("Question N of M")
1. Watch the timer; it turns coral in the last five seconds.
2. Answer by type: pick one choice ("Choose one answer, then lock it in."), tick every correct choice ("Select every correct answer, then lock in your choices."), pick True or False, or type in **Your short answer**.
3. Click **Lock in answer** ("Confirming your answer…").

**What happens:** "Your answer is locked in." You don't learn whether it's right until the reveal. "Your private progress" below shows Answered, "Correct, revealed" and "Revealed points".

**Rules & limits:**
- One answer per question; it can't be changed ("Your answer is already locked in.").
- At zero: "Answer time has ended. Let's learn from the reveal." Late answers are refused.
- Short answers: up to 300 characters; capitalization and extra spaces don't matter.
- Correct answers earn 500–1,000 points (faster earns more); wrong or missing answers earn 0.
- Keyboard: Tab to the choices, Space to select, then submit.

#### Read the reveal
**Who:** Players · **Where:** the room after the host reveals ("Time to reflect")
1. Read your result: "That's right! +N points.", "A useful chance to learn…" or "No answer this round…".
2. Read "The answer" (or "An accepted answer"), the explanation, the source if any, and "Your answer: …".

**What happens:** The host moves to the next question; it appears automatically.

#### See the results and the opt-in podium
**Who:** Players · **Where:** the room after the host finishes ("A little more confident, together.")
1. "Your private progress" shows answered, correct and points, plus your reward.
2. "The opt-in podium" shows up to three players, "Place 1" to "Place 3", with display name, @username and points.
3. **View your achievements**, **Keep practicing** or **Back to Live Quiz**.

**What happens:** Everyone who answered at least one question gets "Participation: +10 XP" and the **Live Wire** badge the first time.

**Rules & limits:**
- The podium ranks only players who turned on **Show me on club leaderboards** and answered something. If the advisor turned leaderboards off: "Progress stays private". With no opted-in players: "Everyone's own progress still counts".
- Your results are seen only by you and the room's host. The host's projector screen never shows private progress.
- Live quiz rewards cap at 60 XP per day (a capped reward reads "Thanks for taking part. Rewards follow account eligibility and daily limits."). Guests get no rewards and never appear on the podium.
- If the host closes the room early: "This room has closed", and no participation rewards are given.

#### Reconnect after a refresh or a Wi-Fi drop
**Who:** Players · **Where:** the room, or **Your rooms** on `/live`
1. Refresh, or reopen the room: your seat, answers and points are saved on the server.
2. If the connection drops, a red notice says "Connection interrupted. This is the last confirmed update; we'll keep trying to reconnect." Answering is paused. Wait, or click **Retry connection**.
3. If your session ended, click **Sign in again**; if your access ended, the room shows "This room is unavailable" (**Back to Live Quiz**).

**Rules & limits:** Reconnecting works in any state, even after the lobby closed. The room checks for updates every 1.5 seconds and retries more slowly after errors. If an answer couldn't be confirmed: "We couldn't confirm your answer. Reconnect and try again while time remains."

#### Reopen a room from "Your rooms"
**Who:** Every signed-in role · **Where:** `/live` → "Your rooms"
1. Click a room. Each shows its title, when it started and "Lobby open", "In progress", "Finished" or "Closed". Player rooms say "Reopen your saved place"; hosted rooms say "Return to your host controls".

**Rules & limits:** Lists your 8 most recent rooms, only ones you joined or host. There's no public room list.

### Speech Studio

Private speaking practice: a timer with timing lights, impromptu Table Topics, a private speech log, and structured feedback from reviewers you invite. No recordings, uploads, direct messages or public ratings. Everyone can use the timer and Table Topics; logging, inviting and reviewing need posting permission (not guests or consent-pending members). Leaders and admins can do all of it and also moderate.

#### Get around Speech Studio
**Who:** Every signed-in role · **Where:** Learn → **Speech Studio** (`/speech`)
1. Tabs: **Studio**, **Timing lights**, **Table Topics**, **My speech log**, **Feedback requests**.
2. "Your next small step" cards: **Draw a topic**, **Open the timer**, **Open my speech log**, **View my requests**.
3. "Your progress, just for you": "Speeches logged", "Feedback received" and "Invitations to review".

**Rules & limits:** Guests and consent-pending members see a note: the timer and Table Topics are theirs to use, but saving speech text or giving feedback isn't available.

#### Time a speech with the timing lights
**Who:** Every signed-in role · **Where:** **Timing lights** (`/speech/timer`)
1. Pick a **Speech type**: Table Topics (impromptu) 1:00/1:30/2:00, Ice Breaker 4/5/6 min, Prepared Speech 5/6/7, Speech Evaluation 2:00/2:30/3:00, Elevator Pitch 0:30/0:45/1:00, Toast or Tribute 1:00/1:30/2:00, Project Presentation 3/4/5, Debate Constructive 3:00/3:30/4:00, Debate Rebuttal 2:00/2:30/3:00, or Custom Timing (times are green/yellow/red; every preset adds 30 seconds of grace).
2. For Custom Timing, fill "Custom lights · seconds" (**green**, **yellow**, **red**, **Grace**) and click **Apply & reset**.
3. Click **Start speaking**; **Pause** and **Resume** as needed; **Reset** starts over.
4. Watch the light, which is always written out too: "Before green · build your message", "Green · minimum time reached", "Yellow · head toward your close", "Red · wrap up", "Over time · grace period ended".
5. After stopping, click **Log this practice** to prefill a log with the type and duration (and topic).

**Rules & limits:**
- Custom times: whole seconds, 1 ≤ green < yellow < red ≤ 7,200; grace 0–300.
- The type can't change while running; changing it resets the timer.
- Timing continues in a background tab; closing the page resets it. The timer never awards XP.
- **Log this practice** appears only for accounts that can post.

#### Project the timer full screen
**Who:** Every signed-in role · **Where:** **Timing lights**
1. Click **Projector / fullscreen**; leave with Esc or **Exit fullscreen**.

**Rules & limits:** If the browser refuses, a message explains it and the timer keeps running in the page.

#### Draw a Table Topic
**Who:** Every signed-in role · **Where:** **Table Topics** (`/speech/topics`)
1. Optionally pick **Choose a category** (Just for fun, School life, Our community, Imagine that, Make your case, Reflect & grow, Civic voices; 150 prompts in all) and **Choose your stretch** (**Every level**, Warm-up, Find your stride, Stretch yourself).
2. Click **Draw a prompt**, then **Draw another** for more.
3. Click **Try it with the timer** to open the timer with the prompt shown.
4. **Reset deck** makes every prompt available again.

**What happens:** "N of M cards left" counts down; cards don't repeat until you reset, even across categories.

**Rules & limits:** The seen list lasts for this visit only. "A prompt is an invitation, not a demand." Skip anything, and use made-up examples instead of personal details.

#### Log a speech
**Who:** Member, Alumni, Leader, Admin (Guest and consent-pending: no) · **Where:** **My speech log** → **Log a speech** (`/speech/log/new`), or **Log this practice** from the timer
1. **Speech title**: 3–120 characters.
2. **Speech type**: one of the presets.
3. **Date spoken · club time**: today or earlier (from 2000 on).
4. **Duration in seconds**: 1–7,200 (90 = 1 minute 30 seconds).
5. **Your reflection · optional**: up to 3,000 characters; **Write** and **Preview** tabs, Markdown supported.
6. Click **Save private speech** ("Saving…"), or **Cancel**.

**What happens:** The log opens at `/speech/log/<id>`. It's always private; "Approved" means that you can invite reviewers. With pre-moderation on, member and alumni logs wait as "Awaiting approval" until a moderator approves them. Leaders' and admins' logs publish at once unless the filter flags them.

**Rules & limits:**
- First approval earns +15 XP (daily cap 45 XP), **First Speech** the first time, and **Confident Speaker** at five approved logs.
- Text is screened for swear words and personal info. No recordings, photos or contact details.
- 5 new logs per 10 minutes ("Please take a short break and try again in Ns.").

#### View your speech log
**Who:** Member, Alumni, Leader, Admin · **Where:** **My speech log** (`/speech/log`, "Your voice, in progress")
1. Each entry shows the date, type, duration, title, its status and "Private · invite-only feedback". Click the title.
2. Page with **Previous** / **Next** (12 per page).

**Rules & limits:** Only your own speeches appear. "Approval never turns a log into a public post." Guests and consent-pending members get an empty page with **Try the timer** and **Find a topic**.

#### Edit a speech log
**Who:** The speaker, if they can post · **Where:** the log → **Edit log**
1. Change any field and click **Save changes**, or **Cancel**.

**What happens:** Edits are screened again. A log goes back to "Awaiting approval" if the filter flags it, if it had been hidden or not approved, or (for members and alumni) while pre-moderation is on. Invited reviewers can't open it until it's approved again.

**Rules & limits:** 20 edits per 10 minutes. Consent-pending members can't edit.

#### Delete a speech log
**Who:** The speaker (also without posting permission) · **Where:** the bottom of the log
1. Click **Delete speech**.
2. In "Delete this speech?", click **Delete speech** again, or **Cancel**.

**What happens:** The log, its invitations and all its feedback are deleted permanently. Rewards already earned stay.

#### Invite reviewers
**Who:** The speaker (Member, Alumni, Leader, Admin; not consent-pending) · **Where:** the log → "Choose your reviewers"
1. Wait until the log is approved ("You can invite reviewers once this speech is approved.").
2. Type a name or username into **Find a reviewer** to narrow the list.
3. Pick someone in **Choose who can read this log**. After an invitation nobody is selected, so you can't invite the next person by accident.
4. Click **Share this log & request feedback** ("Inviting…").

**What happens:** "Invitation saved. Only this reviewer can open your speech and write their review." They appear as "@username · invited to this speech" and get the notification "A speaker invited your feedback".

**Rules & limits:**
- Up to five active invitations per speech ("Five reviewers are invited. Revoke an invitation to make room…").
- Only active accounts that can post are listed: not you, guests, consent-pending or paused members.
- An invitation shares the title, date, duration and reflection. Reviewers never see each other's feedback.
- 10 invitations per 10 minutes.

#### Revoke an invitation
**Who:** The speaker (also without posting permission) · **Where:** "Choose your reviewers"
1. Click **Revoke** next to the reviewer.
2. In "Revoke <name>'s invitation?", click **Revoke invitation**, or **Cancel**.

**What happens:** "Invitation revoked." The reviewer loses access at once. Feedback they already wrote stays with your log. You can invite the same person again later.

#### Read feedback on your speech
**Who:** The speaker · **Where:** the log → "Feedback for your next step"
1. Each card shows "<Name>'s feedback", "Private review", the level for all seven criteria, "Glow · keep doing this", "Grow · something to try" and "A moment that mattered".

**What happens:** You get "Kind feedback is ready" each time a review is approved.

**Rules & limits:** Only approved feedback appears to you, also if you're a student leader. Pending, hidden or rejected reviews stay with their author and the other moderators.

#### Give feedback as an invited reviewer
**Who:** Invited reviewers (Member, Alumni, Leader, Admin; not consent-pending) · **Where:** **Feedback requests** (`/speech/feedback`) → **Review this speech**
1. Read the speaker's reflection.
2. Under "Seven ways to grow", choose a level for each criterion: Structure, Delivery and Voice, Body Language, Content and Evidence, Audience Connection, Language and Word Choice, Time Management. Options: **Choose a level…**, then "1 · Getting started", "2 · Developing", "3 · Strong", "4 · Shining". **Compare all levels** explains each level.
3. Write **Glow · a specific strength**, **Grow · one doable next step** and **A moment you noticed** (10–1,000 characters each; prompts under each box).
4. Click **Send kind feedback** ("Saving feedback…").

**What happens:** "Thanks! Only you and moderators can see this until it is approved." (or "Feedback saved for the speaker…" when it publishes at once). The request then shows "Review saved" and **Open my review**.

**Rules & limits:**
- Every criterion needs a level ("Choose a level from 1 to 4 for every criterion."). There's no total score.
- One review per invitation; you can't review your own speech.
- First approval earns +5 XP (daily cap 25 XP); **Kind Critic** after five approved reviews.
- The list shows only invitations on approved speeches. If the speaker revokes, the speech disappears from your list.
- 10 saves per 10 minutes.

#### Edit or delete your feedback
**Who:** The review's author · **Where:** the speech page ("Refine your feedback" and your own feedback card)
1. Change it and click **Save my feedback changes**, or click **Delete my feedback** → **Delete feedback**.

**What happens:** Edits are screened again and may wait for approval. After deleting, you can write a new review while still invited, but it won't earn a second reward. If the deleted one was hidden or not approved, the new one waits for approval.

#### Know how speech moderation and privacy work
**Who:** Everyone using Speech Studio · **Where:** every log and review
1. Use **Report** on any log or review that worries you.

**Rules & limits:**
- A log is seen only by its speaker, reviewers with an active invitation (only while it's approved) and moderators.
- Leaders and admins moderate logs and reviews in the shared moderation queue. Leaders can't moderate their own, or
  feedback about their own speeches.
- Authors are notified "Your speech log was approved" or "Your speech feedback was delivered"; if something isn't approved,
  the notice starts with "Not approved:" and links to it.
- Nothing in Speech Studio shows on your public profile.

### Writing Lab

A private desk for writing: start from a prompt or a blank page, keep versions, ask other members for feedback, and send
a finished piece to Blog Studio. Nobody can open your drafts, not even club leaders or the Advisor; others only see a
version you share. No grades, no scores. Three tabs: **My desk** (your drafts), **Prompts** and **Give feedback**.

#### Start a draft
**Who:** Everyone signed in · **Where:** Learn → **Writing Lab** (`/writing`)
1. From a prompt: open **Prompts**. Choose a kind of writing (**Persuasive**, **Story**, **Informative**, **How-to**,
   **Reflective** or **Speech**), or type a word in **Search prompts** and click **Search**. Then click **Write about
   this**. If you already started that prompt, you see **Continue your draft** and **Start again** instead.
2. Or from a blank page: click **New draft** and choose a kind of writing under "What are you writing?".
3. Fill in **Title** and **Word goal** if you like; both can wait. Click **Start writing**. You can keep up to 100 drafts.

#### Write, and let it save by itself
**Who:** The writer · **Where:** **My desk** → your draft
1. Type a title and your text. **Preview** shows how it will look. The buttons above the text add bold, links and lists.
2. There's no save button. Your words save about a second after you stop typing, and when you leave the box or the page:
   "Saving…", then "Saved" at the bottom. Ctrl+S (Cmd+S on a Mac) saves right away.
3. Next to the text are your word goal (**Change goal**) and the tabs **Prompt** (or **Tips**), **Feedback** and
   **Versions**. On a phone, the tabs are buttons above the text. On a computer, **Focus mode** hides them all.
4. **More options** (⋯) has **Copy all text**, **Download a copy** and, for a speech, **Practice with the timer**.

**Rules & limits:**
- "Couldn't save, retrying…": keep the page open. Your words stay in the box and save when the connection is back;
  **Try again** tries at once. The site asks before you leave with unsaved words.
- "You're signed out": sign in again in another tab, come back and click **Try again**.
- "This piece changed somewhere else": you changed it in two tabs or on two devices. Open **See how they differ**, then
  click **Keep the text in this tab** or **Use the newer text**. The other text is saved as a version.
- Up to 20,000 characters. If you paste more, the end is cut off, and the page tells you.

#### Save, compare and restore versions
**Who:** The writer · **Where:** your draft
1. Before a big change, click **Save a version**, then **Save version**. **What's in this version?** is optional.
2. Open **Versions** and click **Compare**. What you added since then is underlined; what you took out is crossed out.
3. To go back, click **Restore**, then **Restore it** (in the comparison: **Restore version N**).

**What happens:** The version's title, text and kind of writing are back. What you had is saved as a version first. Only you
see versions; the latest 20 stay.

#### Ask for feedback
**Who:** Member, Alumni, Leader, Admin · **Where:** your draft
1. Click **Ask for feedback**. The piece needs a title and at least 30 words.
2. If you like, write what you want to know in **What should readers look for?**. Click **Share this version**.
3. If you see "Take one more look before you share", the automatic check found something, such as a phone number. Click
   **Keep writing** and change it, or **Share it anyway**; then a moderator always reads it first.

**What happens:** The site freezes a copy: "Version 1 is waiting for approval". A club leader or the Advisor checks that
it's kind and safe, not how good it is. Then you get "Your draft is with readers", and every member can read that copy
until you take it back. It's never public. Clean pieces skip the wait when **Pre-moderation** is off, or when a leader or
the Advisor wrote them. A piece's first approval earns 15 XP (up to 45 a day); your first also earns **Writer's Desk**.

**Rules & limits:**
- What you write afterwards stays private. **What readers see** shows their copy. Once your title, text or kind of writing
  is different from it, **Share my latest text** replaces it.
- "Version 1 wasn't approved" or "A moderator hid version 1" above your text: members can't read it. Ask a club leader
  what to change, then share it again. It's always checked again, also if you take it back first.
- Up to five of your pieces can be with readers at once.

#### Read and use feedback
**Who:** The writer · **Where:** your draft → **Feedback**, or "Feedback you received" on **My desk**
1. Open the notification "You have new feedback on your writing", or a draft marked "1 new".
2. Read the **Glow** (what works), the **Grow** (what to try next) and the **One question**. Only you, the person who
   wrote them and moderators see them. You decide what to use.
3. Change your text. **What changed since version N** compares it with the version that reader saw.
4. Click **Share my latest text** for another round, or finish.

#### Take a draft back
**Who:** The writer · **Where:** the note above your text
1. Click **Take it back**, then **Take it back** again (or **Leave it shared**).

**What happens:** Members can't open it any more, right away. Feedback you have stays, and you can share again. If
someone reported it, moderators can read that version until the report is closed.

#### Finish, reopen and send to Blog Studio
**Who:** The writer (Blog Studio: not Guest or Waiting for parent) · **Where:** your draft
1. Click **Finish**, then **Finish it**. The text is saved as a version and locked, and readers can't open it any more.
   It moves to **Finished** on **My desk**. **Reopen** lets you change it again.
2. To publish it, click **Send to Blog Studio**, then **Send the copy**. Your new blog draft opens. Add a cover and
   topics there and click **Submit for review** (Part 2, "Blog Studio").

**What happens:** The blog draft is a private copy until a reviewer publishes it. Later changes in one don't change the
other. The button becomes **Open in Blog Studio**; if you delete the blog draft, you can send the piece again.

#### Delete a piece
**Who:** The writer · **Where:** **More options** (⋯) → **Delete this draft**; for a finished piece, **Delete**
1. Click **Delete it**. This can't be undone.

**What happens:** The text, its versions and its feedback are gone. A copy in Blog Studio and your XP stay. If
someone reported the piece, moderators keep a copy of what was reported until they've decided.

#### Give feedback on a member's draft
**Who:** Member, Alumni, Leader, Admin · **Where:** **Give feedback** (`/writing/review`)
1. Click a draft. The ones marked "No feedback yet" need a reader most.
2. Read it once without stopping. If the writer has a question, it's above the text. The numbers in the margin help you
   point to a paragraph.
3. Fill in **Glow** (one thing that works), **Grow** (one thing to try next) and **One question**. If you don't know how
   to begin, click a starter such as "The strongest part was…". Then click **Send my feedback**.

**What happens:** A moderator checks it first, with the same exceptions as for drafts. "Your feedback was delivered"
means the writer can read it. That earns 5 XP (up to 25 a day). Feedback on five drafts or speeches earns **Kind Critic**.

**Rules & limits:**
- 10–1,000 characters per box. Write about the text, not the person, and leave out private details.
- Other readers never see it. You can't review your own piece. A newer version of a draft can get new feedback.
- If the writer shares a newer version while you're typing, your notes stay in the boxes. Read the new version, check
  that they still fit, then click **Send my feedback**.
- Feedback that was hidden or not approved is always checked again, also if you delete it and send it again.
- **Change my feedback** → **Save my changes** works while that version is with readers. **Delete** → **Delete it**
  always works: on the draft's page or, for older versions and drafts taken back, under "Feedback you gave".

#### Report a draft or feedback
**Who:** Everyone who can read it · **Where:** under a member's draft, or on feedback you received
1. Click **Report**, or the flag on feedback. Choose a reason and click **Send report** (Part 2, "Reporting content").

#### Check shared drafts and feedback (moderators)
**Who:** Leader & Admin · **Where:** Admin console → **Moderation** → **Shared drafts** or **Writing feedback**
1. Read all of it. Click **Approve**, **Hide** or **Don't approve** (Part 3, "Moderation queue"). The draft's own page
   has **Approve**, **Hide** and **Restore** too, also for the "Feedback from others" under it.

**Rules & limits:** You only see what was shared, never drafts or notes, and after a take-back only while a report is
open. Leaders can't decide on their own words, and don't see waiting feedback about their own piece. Another leader
or the Advisor handles those.

#### What guests and members waiting for a parent can do
**Who:** Guest, Waiting for parent · **Where:** **Writing Lab**
1. Both can use the prompts, write, save versions, finish and delete. All of it stays private.
2. Neither can ask for feedback, give feedback or send a piece to Blog Studio. A note on the page says why.
3. Members waiting for a parent can read and report shared drafts. Guests can't open them.

---

## Part 2 — Members: community and club

This part covers **Announcements**, the **Forum**, **Q&A**, **Resources**, **Blog Studio** and the public blog, **Meetings**,
**Events**, **Volunteer**, and the shared **Report** button, as Members and Alumni use them. Members and Alumni have the same rights here. Student Leaders
and the Advisor can do everything below too; their extra tools (moderation, blog review, meeting management, hours
approval) are in Part 3 and Part 4.

Rules that apply in every area:

- *Guests* can read the Forum and Q&A, follow the meeting schedule, browse volunteer listings, read the public blog
  and report content. They can't post, react, RSVP, check in or log hours.
- *Members waiting for parent consent* ("Waiting for parent") can't post in the Forum or Q&A, react, mark answers
  helpful or write for the blog, but they can still delete their own earlier posts. They *can* RSVP, check in, log
  volunteer hours, earn XP for those, and report content.
- **Paused** accounts can't sign in, so nothing here is available to them.
- *Pre-moderation:* while **Pre-moderation** is on (the default; the Advisor can turn it off in Settings), new Forum and Q&A
  posts from Members and Alumni wait for a moderator. Posts from Student Leaders and the Advisor go live right away.
- *Safety filter:* Forum and Q&A posts are checked for inappropriate language and personal details (email address,
  phone number, street address, social media or messaging handle). A flagged post waits for a moderator, whoever wrote
  it. A waiting post shows **Awaiting approval**, and only you and the moderators can see it.
- *Moderator decisions:* when a moderator approves your waiting post, you get "Your post is live" (private things like
  speech logs get their own wording). If they don't
  approve it, you get "Not approved: <title>", with a link so you can change it. Hiding a post sends no notification.
- *Notifications* arrive under the bell at the top right (**Notifications**; **See all** opens `/hub/notifications`).
  A new badge always sends "New badge: …".
- *Rate limits:* every write action has a per-person limit. If you hit one, the message says how many seconds to wait
  (for example "You're going a little fast — please try again in 40s.").

### Announcements

Official news, reminders and deadlines from the club. Everyone who signs in can read and confirm them, also guests and
members waiting for parent consent. A new one sends you a notification and shows up in My Hub.

#### Read and filter announcements
**Who:** Everyone who signs in · **Where:** Home → **Announcements** (`/announcements`)
1. Open **Announcements** in the left sidebar. The number beside it is how many you haven't read.
2. "Pinned" ones come first, then "Latest", newest first. Unread ones have a dot, and the line above the list counts
   them, for example "2 unread of 5 announcements · 1 to confirm".
3. To filter, select a category such as **Reminders** or **Deadlines** (only the ones in use appear), or **All**.
4. Select an announcement to read it. **Newer** and **Older** at the bottom open the ones around it.
5. To clear every dot at once, select **Mark all as read**. This doesn't confirm anything.

**What happens:** Opening an announcement marks it and its notification as read. "Updated" shows when its text changed.

**Rules & limits:**
- Nobody can see which announcements you opened. Student Leaders and the Advisor only see how many people did.
- When one ends or is taken down, it disappears, and so does its notification.
- You can't reply to an announcement.

#### Confirm that you've read an announcement
**Who:** Everyone who signs in · **Where:** an announcement marked **Please confirm**
1. Open the announcement and read it.
2. Under "Please confirm you've read this", select **I've read this**.

**What happens:** "Thanks for confirming." The button is replaced by "You confirmed this on …" with the date and time.

**Rules & limits:**
- Student Leaders and the Advisor can see who hasn't confirmed yet. You can't undo a confirmation.
- After an important change, everyone can be asked again: the announcement is unread, and **I've read this** is back.

### Forum

The Forum (`/forum`) is the members-only discussion board: six categories, discussions with flat replies, and four
reactions. Everyone signed in can read it. Members, Alumni, Student Leaders and the Advisor can post.

#### Browse the categories

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: read only) · **Where:** Community → **Forum**
(`/forum`)

1. Open **Forum** in the left sidebar.
2. Under **Categories**, each card shows the category's description, how many discussions you can see, the newest one
   ("Latest: …") and when it was last active.
3. Click a card to open that category (`/forum/c/<slug>`).
4. Below the cards, **Latest discussions** lists the six most recently active discussions from all categories,
   including your own that are still **Awaiting approval**.

The six categories:

| Category | What it's for |
| --- | --- |
| **Introductions** | New here? Say hello and share one thing you hope to try this term. |
| **Speech Practice** | Swap warm-ups, speaking tips, and ideas for your next talk. |
| **Writing Workshop** | Set writing goals, ask for revision ideas, and celebrate finished drafts. |
| **Civic Ideas** | Talk through local issues, how government works, and ways to improve our community. |
| **Volunteering & Projects** | Plan service projects and trade notes on helping out around Bellevue. |
| **Lounge** | Friendly off-topic chat: good books, fun facts, and small wins. |

**What happens:** Official club news isn't here any more: it has its own page, **Announcements**. If the old Announcements
category still has discussions, they stay readable there, but nobody can start new ones.

**Rules & limits:**
- The side panel has **Find a discussion** (a search box) and **How we talk here**: four short guidelines and a
  **Read the community guidelines** link (`/guidelines`).
- Guests and members waiting for parent consent see a note at the top of the forum pages saying they can read but not
  post, reply or react. They don't see **Start a discussion**.
- The hub's **Recent discussions** card also shows the newest published discussions, with an **Open the forum** link.

#### Filter and page through a category

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: the full list only) · **Where:** **Forum** → a
category (`/forum/c/<slug>`)

1. Discussions are listed with **Pinned** ones first, then by most recent activity.
2. Use the chips next to **Discussions**:
   - **All discussions**: everything you can see in the category.
   - **No replies yet**: published discussions that have no replies and aren't locked. Good for finding someone to
     help.
   - **Started by me**: your discussions in this category, including ones **Awaiting approval**.
3. If there are more than 20, use **Previous**, **Next** or a page number at the bottom.

**What happens:** Each row shows the author, when it was started, the number of replies and when it was last active.
Small flags above the title show **Pinned**, **Locked** or **Awaiting approval**. Click a row to open the discussion.

**Rules & limits:**
- 20 discussions per page.
- The filter chips only appear where you can start a discussion, so members don't see them in **Announcements**, and
  guests and members waiting for parent consent don't see them anywhere.
- Empty filters say so, for example "Every discussion has a reply" or "You haven't started a discussion here yet", with
  **Show all discussions**.

#### Start a discussion

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: no) · **Where:** Community → **Forum** →
**Start a discussion** (`/forum/new`)

1. Click **Start a discussion** on the forum home or inside a category. From a category, that category is already
   selected.
2. Under **Category**, click a category card.
3. Type a **Title**.
4. Write **Your post**. The editor has:
   - **Write** and **Preview** tabs;
   - a toolbar: **Bold** (Ctrl+B), **Italic** (Ctrl+I), **Link** (Ctrl+K), **Bulleted list**, **Numbered list**,
     **Quote** (on phones only the first three show);
   - a character counter, and a reminder to be kind and keep personal details private.
5. Click **Post discussion** (or **Cancel**).

**What happens:**
- You land on your new discussion. If it went live, you see "Your discussion is live!" and a short celebration.
- If it has to wait, the toast says "Thanks! A moderator will review your discussion soon — until then only you can see
  it." The post shows **Awaiting approval** and the note "Only you and the moderators can see this discussion until
  it's approved." Classmates who open the link see **This discussion isn't available**.
- If the safety filter flagged it, the note adds "Our safety filter noticed:" and what it found (for example
  **Phone number**). Editing that out helps a moderator approve it.
- When it's published (right away, or when a moderator approves it), you earn +3 XP. Your first published
  discussion or reply also earns the **Conversation Starter** badge.

**Rules & limits:**
- Title: 3–120 characters. Post: 10–5,000 characters.
- Markdown works: bold, italic, lists, quotes, links, plus tables and strikethrough. Raw HTML is removed. Images from
  other websites aren't shown (only their description). Links to other sites open in a new tab.
- When pre-moderation is on, the form says "A moderator reviews new posts before classmates can see them. Until then,
  yours shows “Awaiting approval” to you."
- Up to 5 new discussions per 10 minutes. Discussion rewards stop at 15 XP per club day.
- Guests and members waiting for parent consent who open `/forum/new` see **Posting isn't open for your account yet**
  and **Browse the forum**.

#### Reply to a discussion

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: no) · **Where:** a discussion
(`/forum/t/<id>`) → **Join the conversation**

1. Open a discussion and scroll to **Join the conversation** at the bottom.
2. Type in **Your reply** (same editor and toolbar as above).
3. Click **Post reply**. It stays greyed out until you type something.

**What happens:**
- The page jumps to your reply, with "Reply posted." If it has to wait, it shows **Awaiting approval** and the toast
  says "Thanks! A moderator will review your reply soon — until then only you can see it."
- When your reply is first published, the discussion's author gets the notification "New reply to “…”", which opens
  your reply. Authors aren't notified about their own replies.
- A published reply earns +2 XP (up to 10 XP per club day), and **Conversation Starter** if it
  is your first forum post.
- Replies from the person who started the discussion are tagged **Author**.

**Rules & limits:**
- Replies: 1–3,000 characters. Up to 10 replies per 10 minutes.
- Replies are listed oldest first, 25 per page. The section title shows the reply count and, with several pages, "Page
  x of y". Links from notifications open the right page and scroll to the reply.
- The reply box only appears on published discussions that aren't locked or removed. Otherwise it is replaced by the
  reason, for example "This discussion is locked, so it can't take new replies." or "Replies open once a moderator
  approves this discussion.", and a "More in …" button for the category.
- Under pre-moderation the box says "A moderator reviews replies before classmates see them." Otherwise: "Replies show
  up right away. Anything the safety filter flags waits for a moderator."
- Guests see "Your account can read discussions but can't reply." Members waiting for parent consent see "You can reply
  once the club advisor confirms your parent's permission."

#### React to a post

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: see counts only) · **Where:** under the opening
post or any reply

1. Click one of the four reaction buttons: **Thumbs up**, **Celebrate**, **Great idea** or **Love this**. Hover to see
   the name.
2. To undo it, click the same button again. While it's selected, the tooltip says "· tap to undo".

**What happens:** The button highlights and its count changes right away. If the save fails, it switches back and shows
an error. Screen readers hear, for example, "You reacted with Thumbs up. 1 reaction."

**Rules & limits:**
- You can use several of the four on the same post, but each one only once.
- Reactions only work on published posts in published discussions. Locked discussions still take reactions.
- Reactions earn no XP. Up to 60 reaction changes per 5 minutes.
- Guests and members waiting for parent consent see the counts (only reactions someone used) but can't click them.

#### Edit your discussion or reply

**Who:** the author (Member, Alumni, Leader, Admin) · **Where:** your discussion (`/forum/t/<id>`)

To edit the opening post:

1. Click **More actions for this discussion** (the ⋯ button next to **Report**).
2. Under **Your discussion**, choose **Edit discussion**. The page **Edit your discussion** opens
   (`/forum/t/<id>/edit`).
3. Change the **Title** or **Your post**. The category can't be changed.
4. Click **Save changes** (or **Cancel**).

To edit a reply:

1. On your reply, click **More actions for this reply** (⋯) and choose **Edit reply** (under **Your reply**).
2. Change the text in place and click **Save reply** (or **Cancel**).

**What happens:**
- The post shows "Edited" with the time. The toast says "Changes saved." or "Reply updated."
- Every edit goes through the safety filter again:
  - Under pre-moderation (Members and Alumni), or if the new text is flagged, the post goes back to
    **Awaiting approval** and classmates can't see it until it's approved ("Changes saved. A moderator will take a
    look before others see them.").
  - A post a moderator hid or didn't approve always goes back to **Awaiting approval** after an edit. It never
    reappears on its own.
  - A post that was waiting only because of a filter flag goes live once the flagged words are gone (when
    pre-moderation is off).
- Edits never earn XP a second time.

**Rules & limits:**
- Up to 20 edits per 10 minutes.
- Replies can't be edited in a locked or removed discussion. The opening post can still be edited when the discussion
  is locked.
- Guests and members waiting for parent consent can't edit. The edit page says **Editing is paused for your account**,
  but they can still delete.

#### Delete your discussion or reply

**Who:** the author, always (also while waiting for parent consent) · **Where:** your discussion (`/forum/t/<id>`)

To delete the discussion:

1. Click **More actions for this discussion** → **Delete discussion**.
2. In **Delete this discussion?**, click **Delete discussion** (or **Cancel**).

To delete a reply:

1. Click **More actions for this reply** → **Delete reply**.
2. In **Delete your reply?**, click **Delete reply**.

**What happens:**
- *A published discussion with published replies* is removed but not erased: your title and post are cleared, the
  page shows **Removed by the author**, classmates' replies stay, and new replies close. Reactions to your opening post
  are removed. Toast: "Your discussion was removed. Classmates' replies stay, under a “Removed by the author” note."
- *Any other discussion* (no published replies, or still waiting for approval) is deleted for everyone, and you go
  back to the category. Toast: "Your discussion was deleted."
- *A published reply with later replies after it* becomes a **Removed by the author** placeholder, so the
  conversation still reads in order. Any other reply is deleted. Its reactions are removed either way. Toast: "Your
  reply was removed."
- If a discussion was already removed by its author and its last remaining reply is deleted, the whole discussion is
  deleted.

**Rules & limits:**
- XP you already earned stays. Up to 20 deletes per 10 minutes.
- A removed discussion has no ⋯ menu; it can't be edited or restored by its author.

#### Search the forum

**Who:** everyone signed in · **Where:** **Forum** → **Find a discussion**, or **Search the forum**
(`/forum/search`)

1. Type a word or phrase in the box ("Search discussions…") and click **Search**.
2. Results show each matching discussion with the match highlighted. If the match is in a reply, the snippet starts
   with "In a reply:".
3. To narrow the results, click a category chip, or **All categories** to widen them again.
4. Use **Previous** and **Next** for more results.

**What happens:** Discussions whose title matches come first, then the most recently active.

**Rules & limits:**
- 2–80 characters. Matching ignores upper and lower case, and symbols such as `%` are matched literally.
- Search looks at titles, opening posts and published replies. Only approved content appears, so your own posts that
  are **Awaiting approval** don't.
- 15 results per page. With no matches you see "No matches for “…”", with **Search all categories** (when a category is
  selected) and **Start a discussion**.

#### Understand pinned and locked discussions

**Who:** everyone signed in · **Where:** category lists and discussion pages

- **Pinned**: a moderator pinned it. Pinned discussions stay at the top of their category.
- **Locked**: no new replies ("This discussion is locked, so it can't take new replies."), and replies in it can't be
  edited. Reactions still work, you can still delete your own replies, and the author can still edit or delete the
  opening post.
- Pinning, locking, approving, hiding and restoring are moderator tools (Part 3).

### Q&A

Q&A (`/qa`) is where members ask questions about writing, speaking, civics, volunteering, the club or the site, and
classmates, Student Leaders and the Advisor answer. **Helpful** marks bring the best answers up, and the person who
asked accepts the one that solved it. Everyone signed in can read; Members, Alumni, Leaders and the Advisor can take
part.

#### Browse, search and filter questions

**Who:** everyone signed in · **Where:** Community → **Q&A** (`/qa`)

1. Open **Q&A**. Questions are listed by most recent activity, 12 per page.
2. To search, type in "Search questions and details…" and click **Search**. Matches are highlighted.
3. Pick a filter (each chip shows a live count for the current topic and search):
   - **All**: every question you can see.
   - **Unanswered**: no published answer yet.
   - **Answered**: at least one published answer (accepted or not).
   - **Mine**: questions you asked, including ones **Awaiting approval**.
4. Pick a topic: **All topics**, **Writing**, **Speaking**, **Civics**, **Volunteering**, **Club**, **Site help** or
   **Other**. The topic pills on each card work as filters too.
5. **Clear filters** resets everything. **Previous** and **Next** move between pages.

**What happens:** Each card shows the number of answers, **Accepted answer** if one was accepted, **Advisor** if the
asker asked the advisor (or **Advisor answered** once the advisor has answered), its topics, the asker, and when it was
asked and last active. Your own questions under review show **Awaiting approval**.

**Rules & limits:**
- Search covers question titles and details, up to 100 characters, matched literally.
- Questions their authors removed don't appear in the list.
- The side panel **How Q&A works** explains the four steps (Ask clearly, Answer kindly, Mark what helps, Accept the
  best) and the rewards ("+3 XP for a question, +5 XP for an answer, and +20 XP when your answer is accepted").
- The hub card **Questions you could help with** shows up to three unanswered questions from classmates; its
  **All unanswered** link opens the **Unanswered** filter.

#### Ask a question

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: no) · **Where:** **Q&A** → **Ask a question**
(`/qa/ask`)

1. Click **Ask a question**.
2. **Your question**: write the question itself. A counter shows how many characters you've used.
3. **Details (optional)**: what you tried and what's confusing, in Markdown (same editor as the forum).
4. **Topics**: pick one to three. When three are picked, the others grey out.
5. Optional: switch on **Ask the advisor** to notify the Advisor. Everyone can still read and answer the question.
6. Click **Post question** (or **Cancel**).

**What happens:**
- You land on your question. If it went live: "Your question is live. Classmates can answer it now!"
- If it has to wait: "Thanks! A moderator will check your question soon — until then it shows “Awaiting approval” and
  only you can see it." A banner explains it, and the answer area says "Answers open once a moderator approves this
  question."
- When it's published you earn +3 XP (up to 9 XP per club day). Your first question earns the
  **Curious Mind** badge.
- With **Ask the advisor** on, the Advisor gets one notification for the question. The question shows **Advisor**, and
  its side panel shows **Asked the advisor**.

**Rules & limits:**
- Question: 10–150 characters. Details: up to 5,000 characters. Topics: 1–3.
- Up to 5 questions per 10 minutes.
- Guests see "Guest accounts can read questions and answers, but asking, answering and voting are for club members."
  Members waiting for parent consent see "You can read every question and answer. Asking, answering and marking answers
  as helpful open up once the club advisor confirms your parent's permission." Neither sees **Ask a question**, and
  `/qa/ask` shows **Reading is open to you**.

#### Answer a question

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: no) · **Where:** a question (`/qa/<id>`) →
**Share what you know** (on your own question: **Add an answer**)

1. Open the question and scroll to the answer box. (Links in the hub card jump straight there.)
2. Type **Your answer**.
3. Click **Post answer**.

**What happens:**
- "Thanks for helping! Your answer is posted." The box clears so you can add another. If the answer has to wait, it
  shows **Awaiting approval** and only you and the moderators see it.
- When your answer is first published, the asker gets "Your question has a new answer".
- A published answer earns +5 XP (up to 25 XP per club day). Answering your own question
  earns nothing.

**Rules & limits:**
- Answers: 10–5,000 characters. Up to 10 answers per 10 minutes.
- You can only answer published questions that haven't been removed.
- Answers are sorted: the accepted one first, then the most **Helpful**, then the oldest. Answers from staff carry an
  **Advisor** or **Student leader** badge.

#### Mark an answer as Helpful

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: see the count only) · **Where:** under an answer

1. Click **Helpful** under an answer that taught you something.
2. Click it again to take your mark back.

**What happens:** The button shows as pressed and its count goes up at once. Screen readers hear how many members
found the answer helpful.

**Rules & limits:**
- One mark per member per answer. You can't mark your own answers; you see "N members found this helpful" instead.
- Only on published answers. Helpful marks earn no XP. Up to 60 changes per 10 minutes.

#### Accept an answer, or unaccept it

**Who:** the member who asked (moderators can also step in, see Part 3) · **Where:** your question (`/qa/<id>`)

1. On the answer that solved your question, click **Accept answer**.
2. To change your mind, click **Unaccept** on it, or click **Accept answer** on a different answer.

**What happens:**
- The answer moves to the top with an **Accepted answer** label. The question's card in the list shows
  **Accepted answer**, and **About this question** adds "· one accepted". Toast: "Marked as the accepted answer. Thank
  you for closing the loop!"
- The first time an answer is accepted, its writer gets "Your answer was accepted!", +20 XP (up to 60 XP per club day) and the **Helpful Answer** badge. Unaccepting and accepting again never pays
  twice. Accepting your own answer to your own question earns nothing.

**Rules & limits:**
- Only one accepted answer at a time. Accepting another one replaces it.
- Only published answers on a published question. Up to 30 changes per 10 minutes.
- If a moderator hides the accepted answer, it stops showing as accepted until it's restored. If its writer deletes
  it, the question has no accepted answer anymore.

#### Edit your question or answer

**Who:** the author (Member, Alumni, Leader, Admin) · **Where:** your question (`/qa/<id>`)

To edit your question:

1. Click **Edit** at the top of your question. The page **Edit your question** opens (`/qa/<id>/edit`).
2. Change the question, details, topics or the **Ask the advisor** switch.
3. Click **Save changes** (or **Cancel**).

To edit your answer:

1. Click **Edit** under your answer.
2. Change the text in **Edit your answer**, then click **Save answer** (or **Cancel**).

**What happens:**
- The question shows "edited" with the time; an answer shows "(edited)".
- Changed words go through the safety filter again. Under pre-moderation (Members and Alumni), or if the new text is
  flagged, the post goes back to **Awaiting approval** ("Changes saved. A moderator will check them before others can
  see …"). A post a moderator hid or didn't approve always goes back for review after an edit.
- Changing only the topics or the **Ask the advisor** switch keeps the current status. Switching **Ask the advisor**
  on later notifies the Advisor, unless they were already notified about this question.

**Rules & limits:**
- Up to 20 edits per 10 minutes.
- Guests and members waiting for parent consent don't get **Edit**, but they can still delete.

#### Delete your question or answer

**Who:** the author, always (also while waiting for parent consent) · **Where:** your question (`/qa/<id>`)

To delete your question:

1. Click **Delete** at the top of your question.
2. In **Delete your question?**, click **Delete question** (or **Cancel**).

To delete your answer:

1. Click **Delete** under your answer.
2. In **Delete your answer?**, click **Delete answer**.

**What happens:**
- *A question someone else answered* (even with an answer still awaiting approval) is removed in place. Its title,
  details and topics are wiped, the page reads **This question was removed**, and the answers stay so others can learn
  from them. No new answers can be added. Toast: "Your question was removed. Classmates' answers stay so others can
  still learn from them."
- *A question nobody else answered* is deleted for good, and you go back to **Q&A**. Toast: "Your question was
  deleted."
- *An answer* is deleted for everyone; there's no placeholder. Points you already earned stay. If it was the accepted
  answer, the question no longer has one. If it was the last answer under a removed question, that question disappears
  too.

**Rules & limits:** Up to 20 deletes per 10 minutes.

### Resources

The club library: links, guides and templates for writing, speaking, civics, media literacy, service and study skills.
What members share is checked by a club leader or the Advisor before others see it. Everyone signed in can use the
library and save things. Guests and members waiting for parent consent can't share resources or mark them helpful.

#### Find something in the library
**Who:** Everyone signed in · **Where:** Community → **Resources** (`/resources`)
1. Type at least two letters in **Search resources** and click **Search**. It looks in titles, descriptions, web
   addresses and the text of guides and templates. **Search** in the top bar finds resources too.
2. Narrow the list with a topic (such as **Civics**), a type (such as **Videos**) or **Staff picks**, which the club
   recommends. Sort with **Newest** or **Most helpful**. **Clear filters** starts over.
3. Or open one of the "Collections", short reading lists for one goal, and work through it from top to bottom.

#### Open, copy or print a resource
**Who:** Everyone signed in · **Where:** any card in the library
1. Click a card. The page says what it is, who it's for, and who shared it or when the club last checked the link.
2. For a link, click **Open article** (or **Open video**, **Open tool** and so on). It opens in a new tab.
3. A guide or template written here opens on the page; "On this page" jumps to a part. **Copy to a document** copies it
   with its tables, to paste into Google Docs or Word. **Print or save as PDF** prints it with boxes to write in.
4. **Ask about this** starts a Q&A question about it (not for guests). **Tell us about a broken link**, or **Tell us
   about a mistake** in a text written here, opens the feedback form. Members waiting for consent see neither.

#### Save a resource or mark it helpful
**Who:** Everyone signed in (**Helpful**: not Guest or Waiting for parent) · **Where:** any card, or a resource's page
1. Click the bookmark on a card, or **Save** on the resource's page. Click it again to take it off your list.
2. Find it again in the **Saved** tab (`/resources/saved`). If you remove one there by mistake, click **Undo**.
3. If it helped you, click **Helpful** on its page. Click it again to take that back. You can't mark your own.

**Rules & limits:** Only you see what you saved. Others see how many members found it helpful, never who. A saved
resource that leaves the library disappears from your list, and comes back if it returns to the library.

#### Share a link
**Who:** Member, Alumni, Leader, Admin · **Where:** **Share a resource** (`/resources/new`)
1. Under "What are you sharing?", keep **A link**. Paste the exact page into **Link**. If it's already in the library,
   the form says so right away and links to it.
2. Fill in **Title**, choose a **Type** and a **Topic**, and answer **Why is it useful?** in one or two sentences of
   your own. **Who is it for?** is optional.
3. Click **Send for approval**.

**What happens:** "Thank you for sharing! We'll tell you when it's approved." Until then only you and the moderators can
see it. That's always so, whoever shares it, even when **Pre-moderation** is off.

**Rules & limits:** It should be free, work without an account and be right for grades 6 to 11. Only full `https://`
addresses: short links such as bit.ly are refused. Title: 5–120 characters. Why it's useful: 20–400. Up to 10 shares an
hour. What you typed stays in that browser tab until you send it; after a reload, **Start over** clears it.

#### Write a guide or template
**Who:** Member, Alumni, Leader, Admin · **Where:** **Share a resource** (`/resources/new`)
1. Choose **Something you wrote** and the type **Guide** or **Template**. Fill in the other fields as for a link.
2. Write 80–20,000 characters in **Your guide** (or **Your template**): `#` starts a heading, `- [ ]` a checklist line,
   and an empty table cell becomes a box to write in. **Start from a simple layout** gives you an example to change.
3. Look at **Preview**, then click **Send for approval**. Write it yourself, and leave out personal details.

#### Follow, edit or delete what you shared
**Who:** Member, Alumni, Leader, Admin · **Where:** **Resources** → **Shared by you** (`/resources/shared`)
1. Each entry shows "Awaiting approval", "In the library", "Not approved" or "Archived", and what that means for you.
2. To change one, click **Edit**, then **Save and send for approval**. Every edit is checked again, so the resource
   leaves the library until it's approved. Saves and helpful marks are kept. If someone else changed it while you were
   editing, nothing is saved and your text stays in the form: copy what you need, then reload the page.
3. To delete one, open it and click **Delete**, then **Delete resource**. This can't be undone. You keep your XP.

**What happens:** Approved: "Your resource is in the library". The first approval earns 8 XP (up to 24 XP a day), and
your first resource also earns the **Resource Scout** badge. Not approved: "Not approved: <title>", with a link and without a reason.
Ask a club leader what to change, then edit it and send it again. You aren't told when a resource is archived.

#### Report a resource
**Who:** Everyone signed in · **Where:** the page of a resource another member shared
1. Click **Report**, choose a reason and click **Send report**. "Reporting content" explains what happens next.

### Blog Studio and the public blog

Members write in **Blog Studio** (`/studio/blog`). A Student Leader or the Advisor reviews every post before it appears
on the public blog (`/blog`), where anyone on the internet can read it. The blog shows the writer's display name only
and has no comments. Writing needs a Member, Alumni, Leader or Advisor account that isn't waiting for parent consent.

#### Write a new post

**Who:** Member, Alumni, Leader, Admin (Guest and Waiting for parent: no) · **Where:** Community → **Blog Studio** →
**New post** (`/studio/blog/new`)

1. Open **Blog Studio** and click **New post**. (Writers also see **Write a post** on `/blog`.)
2. Fill in **Title**.
3. Optional: **Summary (optional)**, one or two sentences readers see on the blog. "Leave it blank and we'll use your
   opening lines."
4. Write **Your post** in Markdown (same editor as the forum). The note under the field is the writing safety notice:
   write in your own words and credit your sources; first names only; no addresses, phone numbers, emails, photos or
   schedules; the public blog shows your display name, never your username.
5. In the side panel, under **Cover**:
   - **Cover emoji**: pick one of 24 emoji (arrow keys move between them).
   - **Cover color**: Teal, Coral, Sun, Leaf, Sky, Grape, Berry or Ink.
6. Under **Topics**, pick up to 3: **Club news**, **Meeting recap**, **Workshops**, **Writing**, **Public speaking**,
   **Civics**, **Community**, **Volunteering**, **Student voices**, **Tips & how-tos**.
7. Check the **Card preview**. It shows your post's card as it will look on the blog, with the word count and "N min
   read". Until the post is long enough, it tells you how many more characters you need before you can submit.
8. Click **Save draft** in the bar at the bottom of the screen, or press Ctrl+S (⌘S on a Mac).

**What happens:**
- The first save creates your private draft and opens its page (`/studio/blog/<id>`) with "Draft saved." Only you can
  see a draft.
- The bar at the bottom stays on screen and shows the save state: **Not saved yet**, **Unsaved changes**, **Saving…** or
  **All changes saved**.
- Leaving with unsaved changes asks first: **Leave without saving?** The browser also asks before a reload or a closed tab.
- If the automatic check spots personal details or unsuitable words, a box
  **Heads up — our automatic check noticed something** lists them (for example "It looks like there's a phone
  number."). Reviewers see this check too.

**Rules & limits:**
- Title: 3–120 characters. Summary: up to 220. Post: up to 20,000. Topics: up to 3 from the fixed list.
- New posts start with the memo emoji on Teal.
- You can keep up to 30 unfinished posts (drafts plus posts with changes requested): "You have 30 drafts in progress.
  Finish or delete one before starting another."
- Up to 60 saves per 10 minutes.
- Guests see "Your account can read the blog, but can't write posts." Members waiting for parent consent are told they
  can write once the Advisor confirms their parent's permission. Neither has **Blog Studio** in the sidebar, and
  `/studio/blog/new` shows **You can't write posts yet**.

#### Submit a post for review

**Who:** the writer · **Where:** **Blog Studio** → your draft (`/studio/blog/<id>`)

1. Open your draft (under **Drafts** in Blog Studio).
2. Click **Submit for review** in the bottom bar.
3. The dialog **Send it to the reviewers?** shows a three-point checklist: no personal info; it's your own writing and
   you credited anyone you quoted; it's kind and respectful.
4. Click **Send for review** (or **Keep editing**).

**What happens:**
- Your latest text is saved and sent. The page reloads with "Sent for review! We'll let you know when a reviewer
  replies." and a small celebration.
- The status becomes **In review**, and a **Waiting for review** box shows when you submitted. You can't edit while it's
  in review, but you can withdraw it.
- Student Leaders and the Advisor get "A blog post is ready for review". A Student Leader's own post is reviewed by
  another leader or the Advisor.

**Rules & limits:**
- The post needs at least 200 characters of text (Markdown symbols don't count): "Write a little more before you submit
  — at least 200 characters." It also needs a title: "Give your post a title first."
- Up to 10 submissions per hour.

#### Withdraw a post from review

**Who:** the writer · **Where:** your post while it's **In review**

1. Open the post (under **Waiting for review** in Blog Studio).
2. In the **Waiting for review** box, click **Withdraw to edit**.
3. In **Withdraw it to keep editing?**, click **Withdraw to edit**.

**What happens:** "Withdrawn — it's a draft again, so you can keep editing." The post leaves the review queue and is a
private **Draft** again. Submit it again when it's ready.

**Rules & limits:** Only posts that are **In review**. Up to 30 withdrawals per 10 minutes.

#### Revise a post when changes are requested

**Who:** the writer · **Where:** your post with status **Changes requested**

1. You get "A reviewer suggested changes to your post". Open it, or find it under **Drafts** in Blog Studio.
2. Read **A reviewer asked for changes**: the reviewer's note, with their name and the date.
3. Make your edits and click **Save draft** as often as you like.
4. Click **Resubmit for review**, then **Send for review** in the dialog.

**What happens:** The post goes back to **In review**, and the reviewers are notified again.

#### Understand a declined post

**Who:** the writer · **Where:** your post with status **Not published**

- You get "Your post won't be published this time". The post page shows **This post won't be published** with the
  reviewer's note.
- It's final: you can't edit or resubmit it. You can delete it and start a new post anytime.

#### Delete a post

**Who:** the writer · **Where:** any of your posts that isn't live (**Draft**, **In review**, **Changes requested**,
**Not published**)

1. Open the post in Blog Studio.
2. At the bottom, under **Delete this post**, click **Delete post**.
3. In **Delete this post?**, click **Delete post**.

**What happens:** "Post deleted." The post is gone for good and you go back to Blog Studio.

**Rules & limits:** A live post can't be deleted ("This post is live on the blog. Ask a reviewer to take it down first —
then you can delete it."). Ask to take it down first. Up to 30 deletions per 10 minutes.

#### Ask to take a live post down

**Who:** the writer · **Where:** your published post in Blog Studio

1. Open the post. The box at the top says "Published on" and the date, with **View on the blog** and
   **Ask to take it down**.
2. Click **Ask to take it down**.
3. In **Ask to take your post down?**, click **Ask to take it down**.

**What happens:**
- "Request sent. A reviewer will take the post down soon." Student Leaders and the Advisor get "An author asked to take
  down their post". Your post shows "You asked to take it down. A reviewer will unpublish it soon.", and the list shows
  **Takedown requested**.
- When a reviewer unpublishes it, you get "Your post was taken down from the blog" with "Done, as you asked. It's a private
  draft in your Blog Studio again.", and only you can open it: keep it, change and submit it again, or delete it. If it's
  published again, it keeps its old address.

**Rules & limits:**
- You can ask once per post; asking again only says "Your request is already with the reviewers." Up to 5 requests per
  hour.
- Only reviewers can edit a live post. If one does, you get "An editor updated your published post".

#### Track your posts in Blog Studio

**Who:** Member, Alumni, Leader, Admin · **Where:** Community → **Blog Studio** (`/studio/blog`)

1. Your posts are grouped, each group with a count:
   - **Drafts**: drafts and posts with changes requested. "Only you can see these until you submit them."
   - **Waiting for review**: posts a reviewer is reading.
   - **Published**: "Live on the public blog with your display name."
   - **Not published**: declined posts.
2. Each row shows the cover, title, summary, a status badge (**Draft**, **In review**, **Changes requested**,
   **Published** or **Not published**), when it was published, submitted or last edited, and "N min read". Published
   posts have **View live**.
3. Click a row to open the post. Its page shows the four steps (Write, Submit, Review, Publish) with your current step
   marked.

**What happens:**
- When a post is first published, you get "Your post is live on the club blog!" (linking to the public post), +50 XP, and the **Published Author** badge. Publishing the same post again never pays twice.
- If a moderator hides a published post after a report, it shows **Hidden by a moderator**, and the post page says
  **A moderator has hidden this post from the blog**. A Student Leader or the Advisor will follow up with you.
- With no posts yet, the page shows **Your first post starts here** with some ideas. **From draft to the club blog**
  explains the four steps.

#### Read the public blog

**Who:** everyone, including signed-out visitors · **Where:** public site → **Blog** (`/blog`)

1. The newest post is the large **Latest story** card (**Read the story**). **More stories** shows the rest in a grid.
2. To filter by topic, click a chip: **All posts**, or a topic that has posts (each chip shows a count).
3. Use **Previous** and **Next** for older posts.
4. Click **RSS feed** to subscribe in a feed reader (`/blog/feed.xml`).

**What happens:** A line above the posts says how many posts there are (for example "4 posts about Civics"). An unknown
topic shows "That topic doesn't exist." with **See all posts**.

**Rules & limits:**
- The first page shows 10 posts (the featured one plus 9); later pages show 9.
- The RSS feed has the 20 newest posts and shows writers by display name only.
- The band at the bottom explains that every post is reviewed. It has **Write a post** for writers, or
  **Member sign in** for signed-out visitors.

#### Read a post

**Who:** everyone; **Report** needs a signed-in account · **Where:** **Blog** → a post (`/blog/<slug>`)

1. The header shows the topics (click one to filter the blog), title, summary, "By" and the writer's display name,
   the date, the reading time and the cover.
2. At the end of the post:
   - **Share** opens a menu: **Copy link** ("Link copied."), **Email a link** and **More options…** (what your device offers).
   - **Report** (signed-in readers only, not on your own post) opens the report dialog (see Reporting content below).
3. **More from the club** shows three more posts, and **All posts** goes back to the list.

**Rules & limits:**
- Writers appear by display name only: never a username, email, photo or profile link.
- There are no comments.
- A post that was unpublished or hidden, or a wrong address, shows **This post isn't available**.

### Meetings

**Meetings** (`/meetings`) is the club calendar: the weekly Tuesday meetings and any special meetings, with RSVPs,
check-in, agendas and minutes. Everyone signed in can follow the schedule. Members, Alumni, Leaders and the Advisor,
including members waiting for parent consent, can RSVP and check in.

#### See the next meeting

**Who:** everyone signed in · **Where:** Club → **Meetings** (`/meetings`)

1. Open **Meetings**. The big card at the top shows **Next meeting** (or **Happening now** during a meeting).
2. Read the date, the title (for special meetings), the time (Pacific) and the place.
3. Check the pills: a countdown label ("Tomorrow", "In 5 days", "Today at 4:20 PM" or **Happening now**),
   **Special meeting**, **Check-in open**, and, for a weekly meeting, its number in the term ("Meeting 3 of 18").
4. Under the date, a live countdown says "Starts in …" or "Ends in …".
5. The bottom of the card shows one of these:
   - **Will you be there?** with the RSVP buttons;
   - **Check-in is open** with **Check in now**, while check-in is open and you haven't checked in;
   - "You're checked in — thanks for coming!" once you have.
6. **View agenda** (or **Meeting details** if no agenda is posted yet) opens the meeting page. **Add to calendar**
   downloads that meeting as a calendar file.

**What happens:** If a meeting before the next one was cancelled, a note above the card says "No meeting on" with the
date and the reason. The header has **Check in**; it turns into **Check in now** while check-in is open and you haven't
checked in. After the last meeting of the term, the card says **That's a wrap for this term**.

**Rules & limits:**
- The hub's **Next club meeting** card has the same RSVP buttons and **Check in now**.
- Guests see "Guests can follow the schedule — RSVPs and check-ins are for club members." instead of the buttons, and
  no **Check in** button.

#### RSVP to a meeting

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent (Guest: no) · **Where:** the
**Meetings** card, a meeting page, or the hub's **Next club meeting**

1. Under **Will you be there?**, click **Going**, **Maybe** or **Can't make it**.
2. To change your answer, click another button. You can change it until the meeting ends.

**What happens:**
- The button is selected right away; if the save fails, it switches back and shows an error.
- Toast: "You're going! +2 XP", "Marked as maybe. +2 XP" or "Can't make it — thanks for letting us know."
- The line under the buttons shows only a count, never names: "Be the first to RSVP", "3 members are going", "You're
  the first one going — nice!" or "You and 2 other members are going".
- In the meeting lists, your answer shows as **You're going**, **You said maybe** or **You can't make it**.
- **Going** and **Maybe** RSVPs get the reminder and any change notices for that meeting.

**Rules & limits:**
- **Going** or **Maybe** earns +2 XP once per meeting (switching back and forth doesn't pay again; up to 10 XP per club
  day). **Can't make it** earns nothing.
- RSVPs close when the meeting ends or is cancelled ("This meeting has ended, so RSVPs are closed.").
- Your RSVP is private: only you and the meeting staff see it. Up to 30 RSVP changes per 10 minutes.

#### Add meetings to your calendar

**Who:** everyone signed in · **Where:** **Meetings** (`/meetings`) and each meeting page

1. For one meeting, click **Add to calendar** on the big card or on the meeting page. It downloads an `.ics` file for
   that day.
2. For the whole schedule, use the **Never miss a Tuesday** box:
   - **Subscribe** adds the club calendar to Apple Calendar or Outlook;
   - **Download .ics** downloads the whole schedule;
   - **Copy link** copies the calendar's address ("Calendar link copied."). In Google Calendar, add it "From URL".

**What happens:** Subscribed calendars update by themselves, including cancellations.

**Rules & limits:** The public calendar lists dates and times only; agendas and minutes stay on the site. The meeting
page doesn't offer **Add to calendar** for cancelled or past meetings.

#### Browse upcoming and past meetings

**Who:** everyone signed in (attendance marks: members only) · **Where:** **Meetings** (`/meetings`)

1. **Coming up** lists the rest of the term by month. The first two months are open; click a month to open or close it.
   Each row shows the date, the title (for special meetings), the time, the place (only when it isn't the usual one),
   pills (**Today**, **Happening now**, **Check-in open**, **Special meeting**, your RSVP) and "N going". Cancelled
   meetings are crossed out and show the reason.
2. **Past meetings** lists earlier meetings, newest first. Each shows your own **Attended** or **Not checked in** mark,
   and a **Minutes** button once minutes are posted. Cancelled meetings say "Cancelled".
3. Click any row to open that meeting's page.

**Rules & limits:** Your attended marks are private. Guests see the lists without them.

#### Check your attendance

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent (Guest: not shown) · **Where:**
**Meetings** → **Your attendance** (side panel)

1. Look at **Your attendance**: "N of M" meetings attended so far, this month's count ("In" and the month), and
   **Last check-in**.
2. Read the tip about the **Perfect Attendance** badge.

**What happens:** Before your first meeting, the box says **Your first check-in is coming up**. Both versions note:
"Only you and the club team can see your attendance." Once a meeting has been held, the hub shows a short version in
its **Your attendance** card.

**Rules & limits:** **How check-in works** (also in the side panel) lists the three steps: RSVP, a leader shows a code
and a QR code at the meeting, then scan it or type the code. Classmates only see how many people are going.

#### Open a meeting page

**Who:** everyone signed in · **Where:** any meeting row, or `/meetings/<date>` (for example `/meetings/2027-01-05`)

1. The header shows the date, the title of the meeting ("Weekly club meeting" when it has none), the time, and "Meeting N of M" or
   **Special meeting**. Pills show the meeting's status, **Check-in open**, your RSVP, and **Attended** or
   **Not checked in**.
2. **Agenda**: posted by leaders before the meeting ("The agenda isn't posted yet" until then).
3. **Minutes**: a short recap posted after the meeting ("Minutes come after the meeting", then "Minutes are on the
   way").
4. **Details**: the date and time (Pacific), the place, and "Special meeting" if it is one.
5. The RSVP box, until the meeting ends (not for cancelled meetings, or once you've checked in).

**What happens:**
- While check-in is open and you haven't checked in, a **Check-in is open** banner shows a countdown ("Closes in …")
  and **Check in now**.
- After you check in: "You checked in at" and the time, "— thanks for coming!", or "A club leader marked you present —
  thanks for coming!"
- After a meeting you missed checking in to: "Were you there but didn't check in? Ask a club leader — they can mark you
  present."
- A cancelled meeting shows **This meeting is cancelled.** and the reason. There's no RSVP or check-in.
- A date without a meeting shows **No meeting that day** with **See all meetings**.

**Rules & limits:** Agendas, minutes and the place are visible only to signed-in accounts. The public calendar shows a
place only when it's the club's usual venue.

#### Check in at a meeting

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent (Guest: no) · **Where:** Club →
**Meetings** → **Check in** (`/meetings/check-in`)

1. At the meeting, a leader puts a 6-character code and a QR code on the screen.
2. Either scan the QR code with your phone (it opens this page with the code already filled in), or open **Check in**
   and type the code into **Check-in code** (six boxes; pasting works).
3. Click **Check in**.

**What happens:**
- The page shows **You're checked in!** with the meeting's title and date, your rewards ("+30 XP"), "Level
  up! You reached level N." if you levelled up, and any **New badge**.
- Buttons: **Open the meeting page** and **Enter another code**.
- The top of the check-in page lists open check-ins with a countdown ("Check-in is open for … — closes in 12:05"), or
  "You're checked in for … Nice!". When nothing is open: "No check-in is open right now. Codes appear on the screen
  during a meeting and only work for a short time."
- If you were already checked in, you see **You're already checked in** and get nothing extra.

*Errors:*
- Wrong code: "That code doesn't match an open check-in. Check the code on the screen and try again."
- Check-in closed (same day): "Check-in for this meeting has closed. Ask a club leader to mark you present."
- Cancelled meeting: "That meeting was cancelled, so check-in is closed."
- Too many tries: after 10 attempts in 10 minutes, "That's a lot of tries — wait N minutes and try again, or ask a club
  leader to mark you present."

**Rules & limits:**
- Codes use capital letters and the digits 2–9, never 0, 1, I, L or O. Lower case, spaces and dashes are ignored.
  **Check in** stays greyed out until all six characters are filled in.
- A code only works while a leader keeps check-in open (15, 30 or 60 minutes) on the meeting day. One check-in per
  person per meeting.
- No phone, or the code stopped working? A club leader can mark you present. You get the same rewards and the
  notification "You're marked present for …".
- Guests see **Check-in is for club members** with **Back to meetings**.

#### Earn meeting rewards and get meeting notifications

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent · **Where:** automatic

*Rewards:*
- **Going** or **Maybe**: +2 XP, once per meeting.
- Checking in (or being marked present): +30 XP, once per meeting (at most 30 XP per club
  day).
- **Present!** badge: your first meeting.
- **Perfect Attendance** badge: you attended every meeting that wasn't cancelled in a calendar month that
  had at least two meetings. It's checked each time you check in, and again when a meeting in that month is cancelled.

*Notifications* (for members who RSVP'd **Going** or **Maybe**, unless noted):
- "Reminder: …": the staff can send one reminder per meeting.
- "Cancelled: …" with the reason, and "Back on: …" if the meeting is restored.
- "New time for …" or "New place for …" when the time or place changes.
- "New special meeting: …": sent to all members when the staff choose to announce a special meeting.
- "You're marked present for …": when a leader marks you present.
- "New badge: Present!" and "New badge: Perfect Attendance".

### Events

Workshops, talks, field trips and projects, besides the weekly meetings. Everyone signed in can read about them.
Members, Alumni, Leaders and the Advisor, including members waiting for parent consent, can sign up, help, check in and
vote for ideas. Other members see how many people signed up, never who. Only Student Leaders and the Advisor see names.

#### Find an event or read a recap
**Who:** Everyone signed in · **Where:** Club → **Events** (`/hub/events`)
1. The big card is the "Next event", with the date, the place and the spots left. Its button opens the event's page.
2. "You're signed up" has your own spots and waitlist places. "Coming up" lists the other events by month. When it has
   different kinds of events, filter it with chips such as **Workshops**. **All** shows every kind.
3. "Past events" has the ones that are over. **Recap** opens what a club leader wrote about it.

**What happens:** Events are also in your **Calendar** and **My Hub**. Cancelled ones stay in the list, with the reason.

#### Sign up for an event, or cancel your spot
**Who:** Everyone signed in, except guests · **Where:** the event's page
1. Read the date, the place, "What to expect" and, when there is one, the note "For your family".
2. Select **Sign up**. The line above says how much room there is, for example "10 of 12 spots left".
3. If every spot is taken, select **Join the waitlist** instead. Not every event has one.
4. If you can't come, select **Cancel my spot** (or **Leave the waitlist**), and again in the dialog.

**What happens:** "You have a spot", and +2 XP, once per event. Or "You're number 3 on the waitlist": when someone
cancels, the first person in line gets the spot right away, with the notification "You're in: …". You're also told about
a new time or place, and when the event is cancelled or back on. If you cancel, you give back your helper role too.

**Rules & limits:** Sign-ups close at the time after "Sign up by", or when the event starts. You can cancel until the
start, but if you sign up again you're at the back of the line, and once sign-ups are closed you can't sign up again.
Nobody moves off the waitlist after the start. Up to 20 sign-ups and cancellations per 10 minutes. If the Advisor pauses
your account past the start of the event or changes it to Guest, your spot goes to the next person and you're told.

#### Help at an event, or join it online
**Who:** Anyone with a spot (not the waitlist) · **Where:** the event's page
1. Under "Lend a hand", select **I'll help** next to a job. **All set** means it's full. **Give it back** undoes it.
2. For an online event, select **Join online** under "Online room". The button appears by itself 15 minutes before the
   start and goes away at the end. The room opens in a new tab.

**What happens:** "You're helping with this". A club leader can also put you down for a job. You're told, and can give
it back.

#### Check in at an event
**Who:** Everyone signed in, except guests · **Where:** **Events** → **Check in** (`/hub/events/check-in`)
1. At the event, scan the QR code on the screen, or type the six-character code into **Check-in code**.
2. Select **Check in**.

**What happens:** "You're checked in" and +30 XP. The first event earns the **Event Goer** badge, the fifth
**Always There**.

**Rules & limits:** You don't need to have signed up. Each event counts once, up to 60 XP a day. You have 10 tries per
10 minutes. No phone, or too late for the code? A club leader can mark you present for the same XP.

#### Suggest an event and vote for ideas
**Who:** Everyone signed in, except guests (waiting for parent consent: voting only) · **Where:** **Events** → **Ideas**
(`/hub/events/ideas`)
1. Under "Suggest an event", fill in **What should we do?** and, if you like, **Tell us more**. Select **Send idea**.
2. **Open for votes** lists the most wanted ideas first. Select **I'd go** for the ones you'd come to, and again to take
   your vote back. **Planned** and **Not this time** show what club leaders answered.
3. **Your ideas** has your own, with **Edit** (until there's an answer) and **Delete**.

**What happens:** Your idea is on the board right away, or once a moderator approves it. You're notified when it's
approved and when it's answered. If an idea becomes an event, its voters are told too.

**Rules & limits:** Up to 5 ideas an hour. Votes are anonymous, and you can't vote for your own idea. If a moderator hid
your idea or didn't approve it, you can still edit it; it stays off the board until a moderator approves the new version.

### Volunteer

**Volunteer** (`/volunteer`) lists verified, youth-friendly volunteer opportunities in Bellevue and the Eastside, and
keeps a private log of your service hours. The Advisor approves the hours; approved hours earn XP and appear on a
printable service record. Everyone signed in can browse. Members, Alumni, Leaders and the Advisor, including members
waiting for parent consent, can log hours.

#### Browse opportunities

**Who:** everyone signed in · **Where:** Club → **Volunteer** (`/volunteer`)

1. The band at the top shows the club's total, "Together we've served N hours": approved hours from all members, with
   no names and no rankings. Your own total appears as "You:" with your approved hours and any entries waiting (click
   it to open your hours).
2. Read the notice **Check with a parent or guardian before you sign up.** It appears with every list of
   opportunities.
3. Under **Verified opportunities**, filter by category: **All**, **Environment**, **Community**, **Education**,
   **Civic**, **Arts** or **Health**. Each chip shows a count.
4. Filter by **Your age**: **Any age**, or an age from 11 to 17.
5. **Clear filters** resets both.

**What happens:**
- Each card shows the organization, the role, a short description, the ages, the place, "Verified" with the month it
  was last checked, and a link to the organization's website (it opens in a new tab).
- With an age filter, cards that need an adult at your age say, for example, "At 12, bring an adult".
- With an age filter, listings that don't post an age move to **Ages not posted — check first**. Ask them, with a
  parent or guardian, before you plan to go.
- The line above the cards reads like "5 opportunities open at age 14 in Environment · 2 more to check first".

**Rules & limits:**
- The header has **My hours** and **Log hours** for members. **My service record** appears at the bottom once you have
  approved hours.
- "Ages shown on cards are a quick guide; the organization's page has the final word." To suggest a new listing, tell
  the club advisor.
- Guests can browse everything but can't log hours.

#### Open a listing

**Who:** everyone signed in (**Log hours here** and **Your hours here**: members only) · **Where:** **Volunteer** →
click a card's title (`/volunteer/<id>`)

1. Use the header buttons:
   - **Visit** plus the website's name: opens the organization's official page in a new tab (you're leaving Civic
     Voices);
   - **Log hours here**: opens the log form with this listing already picked.
2. Read **About this opportunity**, **Good to know** (practical notes, when there are any) and the parent or guardian
   notice.
3. **At a glance** lists the organization, who can join (in the organization's own words, plus "Under N? Come with a
   parent, guardian or other adult." when that applies), where, the official page, and when it was last checked.
4. **Your hours here** shows your approved hours for this listing and any waiting for review, with **Log hours** and
   **My log**.
5. **More ways to help** suggests three other listings, from the same category first.

**Rules & limits:** Listings that were archived are gone for members: the link shows **This listing isn't available**.

#### Log your hours

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent (Guest: no) · **Where:**
**Volunteer** → **Log hours** (`/volunteer/hours`, the **Log new hours** form)

1. **Where did you serve?**: pick a listing from the list (grouped by category). If the place isn't listed, pick
   **Somewhere else (type the organization)** under "Not listed".
2. If you picked "Somewhere else", type the **Organization**.
3. **What did you do?**: a few words, such as "Sorted donated food and restocked shelves".
4. **Date**: the day you served. It's filled in with today's date.
5. **Hours**: in quarter hours. The hint under the box turns it into hours and minutes ("= 1 h 30 min").
6. Optional: **Reflection (optional)**: what you learned, or what surprised you.
7. Click **Log hours**.

**What happens:**
- "Logged N hours! The club advisor will review your entry soon." with **Log more hours** and **See my entries**.
- The entry appears under **Your entries** as **Waiting for review**. The Advisor gets "New service hours to review".
- Your entries are private: only you and the Advisor can see them (Student Leaders can't).

**Rules & limits:**
- Each entry covers one day of service. You can log several activities on the same day as separate entries.
- **Date**: today or earlier, at most one year back (Pacific time). "You can't log hours for a future date." / "You can
  log service from the past year only."
- **Hours**: 0.25 to 12 per entry, in quarter hours ("Use quarter hours, like 1, 1.25, 1.5 or 1.75."). Split longer
  service into separate days.
- At most 12 hours per day across your waiting and approved entries: "You already logged N hours on … You can add up to
  N more for that day."
- The same organization, activity and hours on the same day is refused as a duplicate: "You already logged this. Check
  your entries below."
- A listing that has been archived can't be picked: "That opportunity isn't listed anymore. Pick “Somewhere else” and
  type the organization instead."
- **Organization**: 2–120 characters. **What did you do?**: 3–200. **Reflection (optional)**: up to 1,000.
- Leave out phone numbers and home addresses. The safety filter points out personal details to the Advisor.
- Up to 20 entries per hour.
- Guests who open `/volunteer/hours` see **Service hours are for club members**.

#### Edit or delete an entry that's waiting

**Who:** the member who logged it · **Where:** **Volunteer** → **My hours** (`/volunteer/hours`) → **Your entries**

1. Find an entry marked **Waiting for review**.
2. To change it, click **Edit**. In **Edit entry**, change the fields and click **Save changes** (or **Cancel**).
3. To remove it, click **Delete**. In **Delete this entry?**, click **Delete entry**.

**What happens:** "Saved. Your entry is still waiting for review." or "Entry deleted."

**Rules & limits:**
- Only entries that are still waiting. Approved and not-approved entries stay on your record ("This entry was already
  reviewed, so it can't be changed.").
- Edits follow the same rules as logging. Up to 60 edits and deletions per 10 minutes.

#### Follow your entries and the Advisor's decisions

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent · **Where:** **Volunteer** → **My hours**
(`/volunteer/hours`)

1. The cards at the top show **Approved hours**, **Waiting for review**, and **Next badge** (progress toward the next
   hours badge).
2. Filter your entries with **All**, **Waiting**, **Approved** or **Not approved** (each with a count).
3. Each entry shows the date, organization, activity and hours; its status (**Waiting for review**, **Approved** or
   **Not approved**); "+N XP" once approved; a link to the listing; the Advisor's note ("Note from" and
   their name); and **Your reflection** (click to open).

**What happens:**
- *When approved,* you get "N hours of service approved!" with the XP and any note. The link opens your hours
  page, scrolls to the entry and shows "Approved: N hours with …!" with **See my record** and a small celebration.
- *When not approved,* you get "Your service hours need another look" with the Advisor's note, and the page says your
  entry "needs another look". Fix what the note asks for, then log it again as a new entry.
- The Advisor can change a decision later. If approved hours are changed to not approved, you get "A change to your
  approved service hours". XP you earned is never taken back, and never paid twice.

**Rules & limits:**
- Approved hours earn 10 XP per hour, rounded (for example, 1.5 hours earns 15 XP). There's no
  daily cap.
- Badges: **Helping Hand** at 5 approved hours, **Community Champion** at 20.
- The Advisor never approves their own hours; another admin has to.

#### Print your service record

**Who:** Member, Alumni, Leader, Admin, and members waiting for parent consent (Guest: no) · **Where:** **Volunteer** →
**My service record**, or **Service record** on **My hours** (`/volunteer/summary`)

1. Choose which hours to include: **All approved service**, or one school year (for example "2026–27 school year";
   school years run from August 1 to July 31).
2. Click **Print or save as PDF**. In the print window, choose "Save as PDF" to keep a copy.
3. If your school needs a supervisor's signature, bring the printout to the club advisor to sign.

**What happens:** The printed sheet shows:
- your display name and grade, "Civic Voices member" and the period;
- total **Approved hours**, the number of organizations, and the date range;
- one table per organization (Date, Activity, Hours), and **Total approved service**;
- who reviewed the entries, the date it was generated, and lines for "Club advisor signature" and "Date".

The app's menus are hidden when you print.

**Rules & limits:**
- Only approved hours appear: no reflections, and no entries waiting or not approved.
- The record shows your display name and grade only, never your username or email.
- **Print or save as PDF** only appears once you have approved hours. Until then the page says
  **Your service record starts with your first approved hours**. Guests see **Service records are for club members**.

### Reporting content

Everything members write for others to read (forum discussions and replies, Q&A questions and answers, blog posts, shared
resources, event ideas, shared drafts and feedback in the Writing Lab, and speech logs and feedback in Speech Studio) has a
**Report** button. Reports are confidential and go to the moderators (Student Leaders and the Advisor).

#### Report a post

**Who:** anyone signed in: Member, Alumni, Leader, Admin, Guest, and members waiting for parent consent · **Where:**

- Forum discussion by someone else: **Report** under the opening post.
- Forum reply by someone else: the flag button on the reply (**Report this reply**).
- Q&A question or answer written by someone else: **Report**.
- Public blog post: **Report** at the end of the post (signed-in readers only).
- Resource shared by a member, event idea, or a draft or feedback in the Writing Lab: **Report** or its flag button.
- Speech Studio logs and feedback also have it (Part 1).

1. Click **Report**. A dialog opens: **Report this discussion**, **Report this reply**, **Report this question**,
   **Report this answer** or **Report this post**.
2. Under **What's wrong?**, choose one reason: **Unkind or bullying**, **Unsafe or worrying**,
   **Shares personal information**, **Spam or off-topic** or **Something else**.
3. Optional: add **Details (optional)**, anything a moderator should know. Don't include anyone's personal
   information.
4. Click **Send report** (or **Cancel**).

**What happens:**
- Toast: "Thanks for speaking up. A moderator will take a look."
- The moderators get "New report to review". Only moderators see reports, and only the Advisor sees who sent one.
  Student Leaders never handle reports about themselves or their own posts.
- The post stays where it is until a moderator acts. They can hide it, dismiss the report, or mark it resolved (Part 3).
  You don't get a notification about the outcome.
- Moderators get a copy of what you reported, so it doesn't help the author to change or delete it.
- As the dialog says: if someone might be in danger, also tell a trusted adult right away.

**Rules & limits:**
- You must choose a reason ("Please choose a reason."). Details: up to 500 characters.
- Reporting the same post again while your first report is still open doesn't create a second report.
- Up to 10 reports per hour ("You've sent a lot of reports recently. A moderator will look at them soon — please try
  again later.").
- Signed-out visitors can't report.

#### Report a person

**Who:** everyone signed in · **Where:** not available in the site

There's no **Report** button for a person or a profile. Report the specific post, and use **Details (optional)** to
explain what's going on. For anything urgent, tell the club advisor or another trusted adult.

---

## Part 3 — Staff tools: Student Leaders and the Advisor

These tools need staff permissions such as `classes.manage`, `announcements.publish`, `events.manage`,
`resources.manage`, `content.moderate`, `blog.publish`, `meetings.manage`, `live.host`, `courses.manage` and
`quizzes.manage`. Student Leaders and the Advisor / Admin both have them. The Advisor can do everything in this part; each
area says where a Student Leader's powers stop.

### Getting around the staff tools

#### Find your tools

**Who:** Leader & Admin · **Where:** **Admin console** (`/admin`)
1. Open **Admin console** from the left sidebar (under **Leaders**) or from the avatar menu.
2. A Student Leader's console sidebar shows **Console** (**Overview**, **Announcements**), **Learn** (**Classes**,
   **Courses**, **Quizzes**), **Community** (**Moderation**, **Reports**, **Blog review**, **Resources**) and **Club**
   (**Meetings**, **Events**). The Advisor also sees **Insights**, **Feedback**, **Volunteer hours**, **Members**,
   **Invites**, **Settings** and **Audit log**. **Search** (Ctrl+K) works here too.
3. Live Quiz hosting isn't in the console: use **Live Quiz** → **Host a quiz** in the members area.
4. To go back, click **Back to My Hub** (sidebar) or **My Hub** (top bar).

**What happens:** A Student Leader who opens an Advisor-only page (for example from an old link) sees **This page is
for the club advisor** and a **Back to the console** button.

#### Check what needs you on the Overview

**Who:** Leader & Admin · **Where:** Admin console → **Overview** (`/admin`)
1. **Needs your attention** lists only things you can act on: sessions you teach today, class work to grade, posts waiting
   for approval, open reports, blog takedown requests, blog posts waiting for review and library links to check. Click a
   row to go to the right page.
2. The **Next meeting** card links to **Meeting tools**. On a meeting day the link reads **Open check-in** or
   **Show the check-in code**.
3. **At a glance** shows **To review** (the moderation queue) and **Open reports**. For leaders, **Quick actions** has
   **Post an announcement**, **Start a class**, **Plan an event**, **Review posts** and **Check reports**, and the header
   button is **Review posts**.

#### Where a Student Leader's powers stop

| Tool | Student Leader | Advisor / Admin |
| --- | --- | --- |
| Classes | Runs only the classes they teach. Never sees other classes' work, grades or rosters. | Every class. |
| Announcements | Posts to members or leaders. Can't post public news or show the site banner. | Everything. |
| Events | Plans members' events. Can't make an event public. | Everything. |
| Resource library | Can't approve or feature what they added themselves. | Everything. |
| Moderation queue | Never sees or decides on their own posts. | Everything, including their own posts. |
| Reports | Never sees who filed a report. Doesn't see reports about themselves or their posts, or reports whose author can't be confirmed (for example, deleted content). | All reports, with the reporter's name and @username, and **Open in Members** for reported members. |
| Forum and Q&A pages | No moderator tools on their own posts. | Moderator tools on every post. |
| Blog review | Can't publish, request changes, decline, edit, unpublish or restore their own posts. | Can review and publish their own posts. |
| Meetings | Same as the Advisor. | Same. |
| Live Quiz | Runs only rooms they created. | Same: only rooms they created. |
| Courses and quizzes | Any manager can edit any course or quiz. Can't put a course on the public website. | Everything. |

- **Leaders in the "Waiting for parent" state** keep their staff tools, but can't write text that members read:
  announcements, meeting titles, places, agendas, minutes and cancel reasons, special meetings, courses, lessons and
  quizzes, and library items. In classes they can't create a class or write sessions, updates, assignments, materials or
  grades. They also can't accept Q&A answers.
- **Audit log.** Every staff decision below is saved. Only the Advisor can read it (**Audit log**, `/admin/audit`).

### Classes (teaching)

Run your classes at `/admin/classes`. A Student Leader can do everything in this chapter in the classes they teach; the
Advisor can in every class. Each class has the tabs **Overview**, **People**, **Sessions**, **Assignments**,
**Gradebook**, **Materials** and **Settings**. **Student view** shows what students see.

#### Create a class, also from a course
**Who:** Leader & Admin · **Where:** Admin console → **Classes** → **New class** (`/admin/classes/new`)
1. Fill in **Title** and **Short summary**. The rest is optional, such as **Size limit**, **Place** and **Online room**.
2. Under "Who can join", choose **Open to every member**, **Join with a code** or **Added by a teacher**.
3. To build on a course, pick it under **Course**. The course and its lessons become the first materials.
4. Click **Create draft class**. Only its teachers and the Advisor see it. "Get the class ready" lists what to add next.

**Rules & limits:** Before they join, members see everything you fill in except **Place** and **Online room**. Texts for
students can't have inappropriate language, phone numbers, emails or social media handles. **Settings** →
**Save details** changes the class later and notifies nobody, so post an update if the usual place changes.

#### Publish the class and share its code
**Who:** Leader & Admin · **Where:** the class → **Overview**
1. Click **Publish class**, and again in the dialog. Students you already added are notified.
2. Under "Invite students", click **Copy join link**, or **Show on screen** for the code and a QR code on a projector.
3. Students open the link, or enter the code at `/classes/join`, and click **Join this class**.
4. If the wrong people have the code, click **New code**, then **Make a new code**. The old code and link stop working.

**Rules & limits:** A published class can't become a draft again. With **Open to every member**, members can also join
from their Classes page. With **Added by a teacher**, there's no code. Nobody can join a full class. You aren't told
when a student joins or leaves: look at **People**.

#### Add or remove students and co-teachers
**Who:** Leader & Admin · **Where:** the class → **People**
1. Click **Add a student** or **Add a co-teacher**, search by **Name or username**, and click **Add**.
2. To remove a student, click the icon at the end of the row, then **Remove student**.
3. For a co-teacher, click **Remove**, then **Remove teacher**. To leave a class yourself, click **Stop teaching**.

**What happens:** People you add are notified (students of a draft class when you publish it). People you remove lose
access at once and aren't told. A student's work, grades and attendance are kept, and come back if they rejoin.

**Rules & limits:** Only Student Leaders and the Advisor can teach. A co-teacher can do everything you can, also remove
you, but a class always keeps one teacher. Guests and the Advisor can't be students. A student waiting for parent
consent can attend but not turn in work; only the Advisor sees this on **People**.

#### Add sessions, one at a time or every week
**Who:** Leader & Admin · **Where:** the class → **Sessions** → **Add sessions**
1. Fill in **Title**, **Date**, **Starts** and **Ends**. An empty **Place** or **Online room** means the usual one.
2. For a series, turn on **Repeat every week** and fill in **Number of weeks** (up to 20). The dialog lists every date.
3. Click **Add session**, or for a series **Add 6 sessions**.
4. To prepare one, open it, write the **Plan** and click **Save plan**. Students can read it right away.

**What happens:** Sessions show on the class page and in students' calendars, without a notification. Students can open
the online room from 15 minutes before the start until the end.

#### Run a session and take attendance
**Who:** Leader & Admin · **Where:** the class → **Sessions** → the session, or "Today" at the top of **Classes**
1. For an online class, click **Online room at …**. It opens your meeting tool.
2. Under "Attendance", click **Present**, **Late**, **Excused** or **Absent** for each student. Click again to clear it.
3. Or mark the exceptions and click **Mark everyone present**, which only fills in students without a mark.
4. Afterwards, write a **Recap** for anyone who missed it, and click **Save recap**.

**Rules & limits:** Attendance opens 30 minutes before the start and can be corrected any time after. **Present** and
**Late** earn 25 XP, once per session; changing a mark doesn't take it back. Students see only their own.

#### Move, cancel or delete a session
**Who:** Leader & Admin · **Where:** the class → **Sessions** → the session
1. To move it, change the date, time or place under "Details" and click **Save session**.
2. To cancel it, click **Cancel session**, fill in **Reason students will see** and click **Cancel session** again. The
   session stays visible with your reason. **Restore session** undoes it.
3. If you added it by mistake, click **Delete session**, and again in the dialog. Its attendance is deleted too.

**What happens:** While the session is still ahead, students are notified of a new time or place, a cancellation and a
restored session, but not of a deletion. A newer notification replaces one about the same session they haven't read.

**Rules & limits:** Clear **Present** and **Late** marks before you cancel it, and all marks before you move it to a
later time.

#### Post an update
**Who:** Leader & Admin · **Where:** the class → **Overview** → "Class updates"
1. Click **Write an update**, fill in **New update** and click **Post update**. Every student is notified.
2. **Pin** keeps it at the top of the class page. **Edit** → **Save update** and **Delete** notify nobody.

**Rules & limits:** Only the writer and the Advisor can edit an update. Students can't reply. A class can notify its
students 30 times an hour, counting updates, published assignments, new due dates and changed sessions together. After
that you have to wait. Cancelled sessions have a limit of their own (40 an hour). The Advisor never has to wait.

#### Set an assignment
**Who:** Leader & Admin · **Where:** the class → **Assignments** → **New assignment**
1. Fill in **Title** and **Instructions**. **Due date** and **Session** are optional. Empty **Points** means no score.
2. Under "Rules", keep or turn off **Accept late work** and **Allow revisions**.
3. Click **Publish assignment**, or **Save as draft** and publish it later from its page.
4. On its page, **Edit** changes it, **Close assignment** stops new work and **Reopen assignment** takes work again.

**What happens:** The class is notified when you publish it and when the due date moves. Students write on the site or
add a link. The first time they turn it in, they earn 20 XP.

**Rules & limits:** The due date must be ahead when you publish. Work turned in during the due minute is still on time.
Moving the date later clears late marks that no longer apply. You can't lower **Points** below a score you gave, or
delete an assignment once someone has turned in work.

#### Grade work and return it
**Who:** Leader & Admin · **Where:** the class → **Overview** → **Start grading**, or an assignment → **Grade**
1. Read the work. A yellow note says what the automatic filter noticed, for example a phone number.
2. Fill in **Score** and **Feedback**.
3. Click **Return to student** (Ctrl+Enter), or **Save** (Ctrl+S) to keep it between teachers for now.
4. Go on with **Grade next: …**, the arrows or the list of students.

**What happens:** Students see the score and feedback only when you return them, and are notified. To correct returned
work, change it and click **Update returned work**. You're notified when work is turned in, and "Waiting for you" on
**Overview** lists all of it, longest wait first.

**Rules & limits:**
- If you move on without saving (a link, the menu, the search or Back), your changes are saved privately. For returned work, you're asked first.
- If the student took the work back or turned in a newer version while you typed, or a co-teacher graded it, nothing is
  saved. **Load the latest version** shows what's there now and keeps your text, in the form or under "What you typed
  before". If you leave instead, you're asked first.
- "Taken back" means the student is changing it, also after the due date. You can read it once it's turned in again.
- Only work turned in on the site can be graded. For a talk in class, ask for the notes or a link.

#### Grade a revision
**Who:** Leader & Admin · **Where:** the same grading page
1. With **Allow revisions** on, students can improve returned work. You see "Revising" until they turn it in.
2. Grade "Version 2" like new work. **What you gave the last version** → **Start from this** brings back the old grade.

**Rules & limits:** While a turned-in revision waits for you, the student doesn't see the old score, and averages leave
it out. Once you save a grade for it, the student can't take it back anymore. Revisions are fine after the due date and
never make work late. Only the newest version is kept.

#### Read and download the gradebook
**Who:** Leader & Admin · **Where:** the class → **Gradebook**
1. Click a score or **To grade** to open that work. A dotted line means saved but not returned.
2. Click **Download CSV** for names, usernames, returned scores, averages and attendance. It never has emails.

**Rules & limits:** Averages weigh scores by their points and count only returned ones. Downloads are audited. The file
is private student data: don't share it, and delete it when you're done.

#### Add materials
**Who:** Leader & Admin · **Where:** the class → **Materials** → **Add material**
1. Choose **Handout**, **Link**, **Course**, **Lesson**, **Quiz** or **Library resource**, and fill in the form. A
   course can bring its lessons along. **Session** ties the material to one session.
2. Click **Add material**. In the list, use the arrows for the order, the pencil to edit and the trash can to remove.

**What happens:** Students see them in your order. Nobody is notified. Deleting a handout deletes its text; anything
else only leaves this class. The list warns you if something was unpublished and students can't open it.

#### Archive, reopen or delete a class
**Who:** Leader & Admin · **Where:** the class → **Overview** → "Class status", or **Settings** to delete it
1. When the class is over, click **Archive class**, and again in the dialog. **Reopen class** undoes it.
2. To delete one made by mistake, click **Delete class**, fill in **Type the class title to confirm** and confirm.

**Rules & limits:** Students can look back at an archived class, but not join, leave or turn anything in. You can still
grade. You can't delete a class once someone has turned in work, or while it's archived.

#### What Student Leaders can't see or do
- **Other classes** aren't in your list, and a link to one says "That class isn't here". You can't see their students,
  work, grades, attendance or codes. To teach one, its teacher or the Advisor has to add you.
- **In your own classes**, you can't read drafts or work a student took back, delete turned-in work, edit another
  teacher's update, or see who is waiting for parent consent.
- **If you're waiting for parent consent**, you can take attendance and manage people, but not write what students read:
  classes, sessions, updates, assignments, materials and grades.
- Only the Advisor can read the **Audit log**. It has every change in a class, without scores, feedback or codes.

### Announcements (writing)

Write official club news at `/admin/announcements`. The tabs are **Published**, **Scheduled**, **Drafts** and
**Archived** (taken down, or past their end date). Student Leaders write for **Members** or **Leaders**, and can edit, pin
and take down each other's announcements. Signed-in readers see who wrote one ("From"); the public pages never say.

**What Student Leaders can't do:** publish, change or take down **Public** news, show or remove the site banner, or
delete an announcement that has been out. The Advisor does that (Part 4).

#### Write an announcement and save a draft
**Who:** Leader & Admin · **Where:** Admin console → **Announcements** → **New announcement** (`/admin/announcements/new`)
1. Fill in **Title** and **Announcement**. **Summary** is optional: lists and the notification show it, or else your
   opening lines. **Button link** (an `https://` address, or a page such as `/meetings`) and **Button text** add a button.
2. Pick a **Category**: **News**, **Reminder**, **Deadline**, **Celebration** or **Safety**.
3. Under "Who can see it", choose **Members** (everyone who signs in, also alumni and guests) or **Leaders** (Student
   Leaders and the Advisor only). **Public** is locked for Student Leaders.
4. If people must confirm that they read it, turn on **Ask readers to confirm**.
5. Look at the "Preview" (**Page**, **Notice board**, **Notification**), then select **Save draft** or press Ctrl+S.

**What happens:** "All changes saved". Only Student Leaders and the Advisor can see a draft. To go on, open it in
**Drafts** and select **Edit draft**. **Delete draft** is there too (Student Leaders: only drafts they wrote).

**Rules & limits:**
- Title: 3–120 characters. Summary: up to 240. Text: up to 10,000. Use first names only for students.
- Refused: inappropriate language, phone numbers, social media handles and emails (except the Advisor's public one).
- If it was changed after you opened it, by someone else or in another tab, nothing is saved. Your text stays on screen.
- Leaving with unsaved text asks first: **Leave without saving?** **Keep editing** takes you back.

#### Publish now or schedule
**Who:** Leader & Admin · **Where:** the editor (a draft's own page also has **Publish now**)
1. Under "When it's up", keep **Right away** and select **Publish now**. Or choose **At a set time**, fill in **Publish
   date** and **Publish time** (Pacific time), and select **Schedule**.
2. Optional, before that: turn on **Take it down automatically** and fill in **End date** and **End time**.
3. The dialog says who can see it, when, and how many people are notified. Confirm, or select **Keep editing**.

**What happens:** "Published. 42 people were notified." or "Scheduled for Mon, Jan 4 at 8:00 AM, Pacific time." A
scheduled announcement appears by itself. Its notification goes out when the next person opens My Hub or Announcements.

**Rules & limits:**
- Everyone who can see it is notified once, except the person who published or scheduled it. People added later aren't.
- To change a scheduled one, open it in **Scheduled**: **Edit or reschedule**, **Publish now** or **Move to drafts**.
- If the account that scheduled it is deleted or may no longer post, it returns to **Drafts** and the Advisor is told.
- Dates must be in the future and within a year. You can publish or schedule 20 times an hour.

#### Edit, pin and follow up a live announcement
**Who:** Leader & Admin · **Where:** **Published** → the announcement
1. Select **Edit**, then **Save changes**. If the audience changed, **Change who can see it?** asks once more.
2. If people have already confirmed it and your change matters to them, turn on **Ask everyone to confirm again** next to
   **Save changes**. Leave it off for a typo: earlier confirmations then still count. If the first people confirm while
   you're editing, saving asks first: select **Save and ask again** or **Save without asking**.
3. **Pin to the top** keeps it above newer ones. **Unpin** lets it move down.
4. "Readers" shows, for example, "30 of 42 read it" and "25 of 42 confirmed". "Not confirmed yet (17)" lists the names.

**What happens:** Changes show right away. The notification that already went out gets the new text, and disappears for
people who can't see the announcement anymore. Names appear only for missing confirmations, never for who opened it.
Asking again sets "Readers" back to zero and shows the announcement as unread to everyone, without a new notification.

#### Take down and restore an announcement
**Who:** Leader & Admin · **Where:** **Published** or **Archived** → the announcement
1. Select **Take it down**, and again in the dialog. It leaves every list, everyone's notifications and the site banner.
2. To bring it back, open it in **Archived**, select **Restore** and confirm.

**What happens:** It's back with its original date, and nobody gets another notification. If its end date has passed, it
comes back as a draft. One that ended by itself is in **Archived** too: **Change the end date** brings it back.

### Moderation queue

One list of member posts waiting for a decision, from the forum, Q&A, the resource library, event ideas, Speech Studio
and Writing Lab. Leaders and the Advisor approve what's kind and on-topic, and hide or don't approve the rest.

#### How posts reach the queue

- **What's checked:** forum discussions and replies, Q&A questions and answers, shared resources, event ideas, shared
  drafts and the feedback on them, private speech logs and private speech feedback. Text is checked when it's posted and
  again on every edit.
- **Shared resources always wait**, even when pre-moderation is off, because a link can lead anywhere.
- **Word and personal-info filter:** anything it flags waits here, whoever wrote it — members, leaders or the Advisor.
  The flags are "Inappropriate language", "Email address", "Phone number", "Street address" and "Social media / messaging
  handle".
- **Pre-moderation:** when the Advisor turns it on (**Settings**), every new post from members and alumni waits here.
  Clean posts from leaders and the Advisor go live right away. The page header shows **Pre-moderation on** or
  **Pre-moderation off**.
- **Edits:** a hidden or not-approved post that its author edits comes back here; it never reappears on its own. With
  pre-moderation on, a member's edit to a live post also comes back here.
- **Not here:** blog posts (reviewed in **Blog review**) and class work (only its teachers read it).
- **Few alerts:** moderators get a notification when someone shares a resource, and the Advisor when someone asks the
  Advisor a question. Nobody is notified about other posts. Check **Needs your attention** on the Overview, or the `/forum`
  banner ("N forum posts are waiting for a moderator." with **Open the moderation queue**).
- Moderators also see waiting, hidden and not-approved posts on the normal forum and Q&A pages, each with a status badge:
  "Awaiting approval", "Hidden" or "Not approved".

#### Review the queue

**Who:** Leader & Admin · **Where:** Admin console → **Moderation** (`/admin/moderation`)
1. Open **Moderation**. **Waiting for review** lists up to 50 items, oldest first, with a total ("N items waiting").
2. Each card shows the content type (for example **Forum replies**), "by" the author's display name, how long ago it was
   posted, a title and the text. Longer texts start folded: open **Read all of it before you decide**. Replies read "Reply in “…”", answers read "Answer to “…”", and speech
   feedback reads "Private speech feedback" with its Glow, Grow and Example.
3. Red pills under the text are the filter's automatic flags.
4. Click **View in context** to open the post on its own page in a new tab.
5. Decide with **Approve**, **Hide** or **Don't approve** (see below).

**What happens:** Once you decide, the item leaves the queue and every count updates.

**Rules & limits:**
- Leaders never see their own posts here, and they're left out of the leader's counts. The Advisor reviews them.
- The **How moderation works** panel explains these rules. Only the Advisor gets its **Moderation settings** button.

#### Filter the queue by content type

**Who:** Leader & Admin · **Where:** Admin console → **Moderation** (`/admin/moderation`)
1. Above the list, click a chip: **Everything**, or one of the types with items waiting, such as **Forum discussions**,
   **Q&A answers**, **Library resources**, **Event ideas**, **Shared drafts** or **Private speech logs**. Each chip has a
   count.
2. The filter stays in the address, for example `/admin/moderation?type=speech_feedback`.
3. If nothing of that type is waiting, you see "No … waiting" and a **Show everything** button. An empty queue says
   **All caught up**, with a **Check reports** button.

#### Approve a post

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Moderation** (`/admin/moderation`)
1. On the card, click **Approve**. There's no dialog.

**What happens:**
- The post goes live. Toast: "Approved. The author was told."
- If the author changed the text after you opened the page, nothing is approved: "The author changed this after you opened
  it. Read the new version, then decide." The page shows the new version right away.
- The author gets "Your post is live" ("A moderator approved it — thanks for sharing!"), linked to the post.
- First publication pays the author's rewards and sends the usual notices:
  - a forum discussion's author gets "New reply to “…”";
  - a Q&A asker gets "Your question has a new answer";
  - a speaker gets "Kind feedback is ready".
- An approved speech log stays private. Approval lets the reviewers the speaker invited open it.

#### Hide a post

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Moderation** (`/admin/moderation`)
1. Click **Hide**.
2. The **Hide this from members?** dialog explains: "It disappears for everyone except moderators and the author. You
   can still approve it later."
3. Optionally write a **Note** (kept in the audit log), up to 500 characters.
4. Click **Hide**, or **Cancel**.

**What happens:**
- Members can't see the post any more. Toast: "Hidden from members."
- The author isn't notified. They still see the post, with a "Hidden" badge.
- To bring it back, use **Restore for members** (forum) or **Restore** (Q&A) on the post's page.
- Speech logs and feedback have no restore button. They come back to the queue only if their author edits them.

#### Don't approve a post

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Moderation** (`/admin/moderation`)
1. Click **Don't approve**.
2. The **Don't approve this post?** dialog says the author gets a gentle, private notice and won't see your note.
3. Optionally write a **Note**, up to 500 characters.
4. Click **Don't approve**.

**What happens:**
- The post is marked "Not approved". Toast: "Not approved — the author was gently told."
- The author gets "Not approved: <title>" with a link to the post: "A moderator didn't approve it. Read the community
  guidelines, then open it to make changes: it will be reviewed again. You can also ask a club leader what to change." Your
  note isn't included.
- The author sees a "Not approved" badge on the post. If they edit it, it comes back to the queue.

**Rules & limits (whole queue):**
- Leaders who try to act on their own post get "You can't moderate your own posts — the advisor will review them."
- Up to 120 decisions per minute, shared with **Reports**.
- Every decision is audited as `content.status_changed` (old status, new status, note). Speech decisions also log
  `speech.log_moderated` or `speech.feedback_moderated`.
- Rewards are paid only the first time a post is published. Hiding and approving again never pays twice.

### Reports

Confidential reports from members land at `/admin/reports`. Look at what was reported, then hide it, keep it up, or
follow up some other way.

#### Review open reports

**Who:** Leader & Admin · **Where:** Admin console → **Reports** (`/admin/reports`)
1. Open **Reports**. The **Open** view is the default and shows "N reports to review".
2. Each card's title is the reason: "Unkind or bullying", "Unsafe or worrying", "Shares personal information", "Spam or
   off-topic" or "Something else". A pill shows "Open", "Resolved" or "Dismissed".
3. Under the title, "Reported … by …" names the reporter:
   - leaders always see "a member";
   - the Advisor sees the display name and @username, or "a former member".
4. The reporter's optional details appear as a quote.
5. **Reported content** shows the post with its current status, flags and **View in context**. For blog posts, that
   link opens the Blog review page.
6. **Reported member** shows the account's avatar, name, @username, role and a "Paused" pill if paused. The Advisor
   also gets **Open in Members**.
7. If the author changed or deleted it after the report, the card shows what it said when it was reported ("It was changed
   after it was reported. This is what it said:"), and below that what it says now. Closing the report erases that copy.
8. When several people reported the same item: "N open reports about this item. Hiding it closes all of them."

**What happens:** Members report with the **Report** button on forum discussions and replies, Q&A questions and answers
(not their own), shared resources, event ideas, Writing Lab drafts and feedback, speech logs and feedback, and public blog
posts (signed-in readers only). The Advisor and the leaders who may handle the report get "New report to review", with the
reason, linked to `/admin/reports`. The reporter doesn't get it, and neither does a leader the report is about.

**Rules & limits:**
- Each view shows up to 100 reports, newest first.
- A member can file 10 reports an hour. A second report from them on an item they already reported is merged into the
  open one.
- No page lets members report an account yet, so **Reported member** cards are rare.
- Leaders don't see reports about themselves or their posts, or reports whose author can't be checked. The Advisor handles those, and they're left out of the leader's **Open** count.

#### Switch between open and closed reports

**Who:** Leader & Admin · **Where:** Admin console → **Reports** (`/admin/reports`)
1. Click a chip: **Open** (with a count), **Resolved**, **Dismissed** or **All**. The address changes, for example to
   `/admin/reports?status=resolved`.
2. Closed cards show who closed them and when ("Resolved by … on …") and the note in quotes. They have no buttons and
   can't be reopened.

#### Hide reported content and close the report

**Who:** Leader & Admin (leaders: never about themselves or their posts) · **Where:** Admin console → **Reports**
(`/admin/reports`)
1. On an open report, click **Hide content**. The button appears only if the content still exists and isn't hidden yet.
2. The **Hide the content and close this report?** dialog says: "Members won't see it anymore (moderators and the author
   still can). Other open reports about it are closed too."
3. Optionally write a **Note** ("the reporter never sees it"), up to 500 characters.
4. Click **Hide & resolve**.

**What happens:**
- The content is hidden, exactly as **Hide** in the queue: the author isn't notified.
- The report becomes "Resolved", and so does every other open report on the same item. They get your note, or the text
  `Item marked "Hidden"` if you left none.
- Toast: "Content hidden and the report closed."
- Audited as `report.resolved` and `content.status_changed`.

#### Dismiss a report

**Who:** Leader & Admin · **Where:** Admin console → **Reports** (`/admin/reports`)
1. Click **Dismiss**.
2. The **Dismiss this report?** dialog says the content stays up (for a member report, nothing changes for the member).
3. Optionally write a **Note**, then click **Dismiss report**.

**What happens:**
- The report becomes "Dismissed". The content doesn't change, and other reports on it stay open.
- Toast: "Report dismissed — the content stays up." Audited as `report.dismissed`.

#### Mark a report resolved

**Who:** Leader & Admin · **Where:** Admin console → **Reports** (`/admin/reports`)
1. Click **Mark resolved**. Use it when you handled the problem another way, for example by talking with the author or
   the Advisor.
2. In the **Mark this report as resolved?** dialog, optionally write a **Note**.
3. Click **Mark resolved**.

**What happens:**
- The report becomes "Resolved". The content doesn't change.
- Toast: "Report marked as resolved." Audited as `report.resolved`.

**Rules & limits (all report actions):**
- Reporters are never told the outcome or who handled it.
- Shares the moderation limit of 120 decisions per minute.

### Inline moderation on content pages

Leaders and the Advisor can also moderate right on the forum and Q&A pages. These actions use the same rules, audit
entries and author notices as the queue, but there's no **Don't approve** on these pages.

#### Approve, hide or restore a forum discussion

**Who:** Leader & Admin (leaders: not their own) · **Where:** **Forum** → a discussion (`/forum/t/<threadId>`)
1. Open the discussion. A waiting post says "This discussion is waiting in the moderation queue — members can't see it
   yet." If the filter flagged it, it also says "Flagged by the safety filter: …".
2. Under the opening post, click the **⋯** button ("More actions for this discussion").
3. Under **Moderation**, choose one:
   - **Approve**, for a waiting discussion;
   - **Restore for members**, for a hidden or not-approved discussion;
   - **Hide from members**, for a live or waiting discussion.
4. **Hide from members** opens the **Hide this discussion from members?** dialog. Optionally add a
   **Note for moderators** (kept in the audit log, up to 500 characters), then click **Hide discussion**.

**What happens:**
- **Approve** and **Restore for members** make the discussion visible. Toast: "Approved — it's visible to members." The
  author gets "Your post is live".
- **Hide from members** shows the toast "Hidden from members." and doesn't notify the author.
- Members can reply only once a discussion is published. A first approval pays the author's reward (and the
  Conversation Starter badge).

**Rules & limits:**
- Leaders don't get the **Moderation** group on their own discussions; the Advisor does.
- Removed-by-the-author discussions have no menu.
- Forum moderator tools allow 60 actions per 10 minutes.

#### Pin or unpin a discussion

**Who:** Leader & Admin (leaders: not their own) · **Where:** **Forum** → a discussion (`/forum/t/<threadId>`)
1. Click **⋯** ("More actions for this discussion").
2. Choose **Pin to top**, or **Unpin** if it's already pinned.

**What happens:**
- Pinned discussions sit at the top of their category and show a "Pinned" badge.
- Toast: "Pinned to the top of the category." or "Unpinned." Nobody is notified.
- Audited as `forum.thread_pinned` or `forum.thread_unpinned`.

#### Lock or unlock replies

**Who:** Leader & Admin (leaders: not their own) · **Where:** **Forum** → a discussion (`/forum/t/<threadId>`)
1. Click **⋯** ("More actions for this discussion").
2. Choose **Lock replies**, or **Unlock replies** if it's locked.

**What happens:**
- A locked discussion shows a "Locked" badge and "This discussion is locked, so it can't take new replies." The reply
  box disappears and authors can't edit their replies. Reactions still work.
- Toast: "Replies are locked." or "Replies are open again."
- Audited as `forum.thread_locked` or `forum.thread_unlocked`.

**Rules & limits:**
- Only leaders and the Advisor can start discussions in **Announcements**, and those start locked. Unlock one to allow
  replies.

#### Approve, hide or restore a forum reply

**Who:** Leader & Admin (leaders: not their own) · **Where:** **Forum** → a discussion (`/forum/t/<threadId>`)
1. Find the reply. A waiting reply has a yellow outline and an "Awaiting approval" badge.
2. Click the reply's **⋯** button ("More actions for this reply").
3. Under **Moderation**, choose **Approve**, **Restore for members** or **Hide from members**.
4. **Hide from members** opens the **Hide this reply from members?** dialog. Optionally add a **Note for moderators**,
   then click **Hide reply**.

**What happens:**
- Same toasts and author notices as for discussions.
- The first approval of a reply also tells the discussion's author "New reply to “…”" and updates the reply count.

#### Approve, hide or restore a Q&A question or answer

**Who:** Leader & Admin (leaders: not their own) · **Where:** **Q&A** → a question (`/qa/<questionId>`)
1. Open the question. A banner explains its status, for example "This question is waiting for approval. Members can't
   see it yet." Moderators also see "Filter flagged: …" under flagged text.
2. Use the buttons under the question details or on an answer:
   - **Approve**, for a waiting item (one click);
   - **Restore**, for a hidden or not-approved item (one click);
   - **Hide**, for a published item.
3. **Hide** opens the **Hide this question?** (or **Hide this answer?**) dialog. Click **Hide question** (or
   **Hide answer**). There's no note field.

**What happens:**
- **Approve** and **Restore**: toast "Published. Members can see it now." The author gets "Your post is live".
- **Hide**: toast "Hidden. Members no longer see it; the author sees a “Hidden” badge." No notice to the author.
- A question's first approval pays its reward and the Curious Mind badge. Until then, the page says "Answers open once a
  moderator approves this question."
- An answer's first approval pays the answerer (not for answering your own question) and tells the asker "Your question
  has a new answer".
- Audited as `content.status_changed`.

**Rules & limits:**
- Leaders see no moderator buttons on their own questions or answers; the Advisor does.
- Removed questions have no moderator buttons, but their answers keep theirs.
- Up to 60 Q&A moderator actions per 10 minutes.

#### Accept or unaccept an answer as a moderator

**Who:** Leader & Admin (and the member who asked) · **Where:** **Q&A** → a question (`/qa/<questionId>`)
1. On a published answer, click **Accept answer**.
2. To undo, click **Unaccept** on the accepted answer.

**What happens:**
- The answer gets an "Accepted answer" label and moves to the top. It replaces any answer accepted before.
- Toast: "Marked as the accepted answer. Thank you for closing the loop!" or "The answer is no longer marked as
  accepted."
- The first time an answer is accepted, its writer gets 20 XP and the Helpful Answer badge (not for answering
  their own question), plus "Your answer was accepted!" (unless they accepted it themselves).
- When a moderator who didn't ask the question accepts or unaccepts, it's audited as `qa.answer_accepted` or
  `qa.answer_unaccepted`.

**Rules & limits:**
- Only published answers on a published, not-removed question can be accepted.
- You can't accept your own answer to someone else's question ("You can't accept your own answer — the member who asked
  decides."). If the accepted answer is yours, only the asker can unaccept it.
- Needs posting permission, so leaders waiting for parent consent can't.
- Up to 30 accept/unaccept actions per 10 minutes.

#### Check private speech logs and feedback

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Moderation**, filtered to
**Private speech logs** or **Private speech feedback**
1. Approve, hide or don't approve speech logs and feedback in the queue. The speech pages have no moderator buttons.
2. **View in context** opens the private log (`/speech/log/<logId>`). It shows "You have moderator access to this private
   context. Use the shared moderation queue for approval, hiding, or rejection."

**What happens:**
- Moderators can read any speech log, its reflection and all of its feedback, whatever their status.
- Approving a log lets its invited reviewers open it, and the first approval pays the speaker's reward.
- Approving feedback shows it to the speaker ("Kind feedback is ready") and pays the reviewer's reward.

#### Take down a reported public blog post

**Who:** Leader & Admin (leaders: not their own posts) · **Where:** Admin console → **Reports** (`/admin/reports`)
1. Signed-in readers can click **Report** on a public post (`/blog/<slug>`), and the report arrives in **Reports**.
2. Open the report. Its content type is **Blog posts**. **View in context** opens the post's review page.
3. Click **Hide content**, then **Hide & resolve**.

**What happens:**
- The post leaves `/blog`, the home page and the RSS feed, and its address returns "not found".
- The writer isn't notified. In Blog Studio they see "A moderator has hidden this post from the blog".
- In **Blog review** the post shows a "Hidden by a moderator" badge. Bring it back with **Restore** on its review page
  (see Blog review).

### Blog review

The public blog is the only place where student writing is open to the whole internet, so every post is read by a
reviewer first. Leaders and the Advisor review at `/admin/blog`.

#### Find posts to review

**Who:** Leader & Admin · **Where:** Admin console → **Blog review** (`/admin/blog`)
1. Use the filter chips:
   - **In review** (the default; oldest submission first);
   - **Changes requested**;
   - **Published** (newest first);
   - **Not published** (declined posts).
2. Each chip shows a count. **In review** is highlighted when there's a post you can review. **Published** is highlighted
   when there's a takedown request.
3. A banner such as "A writer asked to take a published post down." appears on the other views, with
   **Show published posts**.
4. Each row shows:
   - the status ("In review", "Changes requested", "Published" or "Not published");
   - "Hidden by a moderator", "Your post" or "Writer asked to take it down", when they apply;
   - when it was submitted, published or reviewed;
   - the title, summary, writer (display name, @username, role), reading time and automatic flags.
5. Click the title (or **Review** / **Open**) to open the review page.
6. The header has **View the public blog** (new tab). The **Before you publish** checklist covers Kind, Private,
   Original, Accurate and Ready for the public.

**Rules & limits:** Drafts never appear here; they're private to their writers. Each list shows up to 100 posts.
Leaders see their own posts, marked "Your post", but get **Open** instead of **Review**.

#### Read a post on the review page

**Who:** Leader & Admin · **Where:** Admin console → **Blog review** → a post (`/admin/blog/<postId>`)
1. **How it reads on the blog** shows the post exactly as readers would see it, with the writer's display name.
2. The **Decision** card explains the status and holds the decision buttons. On phones, use **Go to the decision**.
3. **Automatic check** lists each flag with a hint, for example "Phone number. It looks like there's a phone number."
   It adds: "The filter can be wrong — read the post and decide. When in doubt, ask for changes."
4. **Earlier note to the writer** or **Note to the writer** shows the last note and who wrote it.
5. **Details** lists:
   - the **Writer** chip (display name, @username, role);
   - when it was submitted and (first) published;
   - its length and reading time;
   - its topics;
   - its link (`/blog/<slug>`);
   - "Started in Writing Lab", when it began there.

**What happens:** If you wrote the post and you're a leader, the Decision card says "You wrote this post, so … or another
student leader will review it." There are no buttons.

#### Publish a post

**Who:** Leader & Admin (the Advisor may publish their own) · **Where:** Admin console → **Blog review** → a post in
review
1. Read the whole post, then click **Publish**.
2. The **Publish this post?** dialog says it goes live with the writer's display name and they earn the Published Author
   badge.
3. If the post has flags, tick **I read the flagged parts and they're OK to publish.**
4. Click **Publish**.

**What happens:**
- The post goes live on `/blog`, the home page and the RSS feed. Toast: "Published! It's live on the club blog."
- The address is made from the title the first time (with "-2", "-3" … if it's taken) and never changes after that.
- The writer gets "Your post is live on the club blog!" linked to the post, plus 50 XP and the Published Author
  badge the first time only. The Advisor gets no notice for their own post.
- Publishing also clears an earlier "hidden by a moderator" mark. Audited as `blog.published`.

**Rules & limits:**
- If the writer withdrew and resubmitted after you opened the page: "The author changed this after you opened it. Read the
  new version, then decide." Close the dialog: the page shows the new version. The same goes for **Restore**.
- If the writer's account is paused or waiting for parent permission: "This writer's account can't publish right now (it
  may be paused or waiting for parent permission)."
- All review decisions share a limit of 60 per 10 minutes.

#### Request changes

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Blog review** → a post in review
1. Click **Request changes**.
2. In the **Ask for changes** dialog, write **Your note to the writer**: 10–1,000 characters, with a counter. The hint
   says "The writer sees this note. Be kind and specific."
3. Click **Send note**.

**What happens:**
- The post moves to **Changes requested**. Toast: "Note sent — the writer can edit and submit again."
- The writer gets "A reviewer suggested changes to your post". In Blog Studio they see "A reviewer asked for changes",
  your note and your name. They can edit and click **Resubmit for review**.
- Audited as `blog.changes_requested`.

#### Decline a post

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Blog review** → a post in review
1. Click **Decline**.
2. In the **Decline this post?** dialog, write **Your note to the writer** (required, 10–1,000 characters).
3. Click **Decline**.

**What happens:**
- The post moves to **Not published**. Toast: "Declined — the writer will see your note."
- The writer gets "Your post won't be published this time" and sees "This post won't be published" with your note.
- They can't edit or resubmit it, but they can delete it and start a new one. Audited as `blog.declined`.

#### View a published post on the blog

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Blog review** → a published post
1. Click **View on the blog**. The live post opens in a new tab.

#### Edit a published post

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Blog review** → a published post →
**Edit post** (`/admin/blog/<postId>/edit`)
1. Click **Edit post**. The page **Edit the published post** says changes go live when you save.
2. Edit any of these:
   - **Title** (3–120 characters);
   - **Summary (optional)** (up to 220 characters; left blank, the opening lines are used);
   - **Your post** (Markdown, up to 20,000 characters);
   - **Cover emoji** and **Cover color**;
   - **Topics** (up to 3);
   - check the result in the **Card preview**.
3. If the post has flags, tick **I checked the flagged text — it's OK to publish**.
4. Click **Save changes**, or **Cancel**.

**What happens:**
- Changes are live immediately and the link stays the same. You return to the review page with the toast "Changes are
  live on the blog."
- The writer gets "An editor updated your published post". Audited as `blog.edited`.

**Rules & limits:**
- New flagged text needs the tick box: "The automatic check flagged this edit (…). Fix it, or confirm it's fine to
  publish."
- Only published posts can be edited here ("Only published posts are edited here"). A leader opening their own post sees
  "You wrote this post".
- Up to 30 staff edits per 10 minutes.

#### Unpublish a post or handle a takedown request

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Blog review** → a published post
1. A writer who asked to take their post down is flagged in three places: a "Writer asked to take it down" badge, the
   banner on the list, and "The writer asked to take this post down … Please unpublish it." on the review page.
2. Click **Unpublish**.
3. In the **Unpublish this post?** dialog, optionally write a **Note to the writer** (up to 1,000 characters).
4. Click **Unpublish**.

**What happens:**
- The post leaves the public blog, the home page and the feed.
- *The writer asked for it:* the post is their private draft again. You land on the review list with "Taken down, as the
  writer asked. It's their private draft again.", because you can't open the post anymore.
- *Otherwise* it goes back to the writer as **Changes requested**. Toast: "Unpublished — the post is back with its writer."
- The writer gets "Your post was taken down from the blog" and reads your note, if you wrote one. Without a note, and if
  they didn't ask, the notification says "Ask a club leader what to change."
- Any takedown request is cleared. Audited as `blog.unpublished`.
- The address stays reserved. If the post is published again, it keeps its link and its first publication date.

#### Restore a post a moderator hid

**Who:** Leader & Admin (leaders: not their own) · **Where:** Admin console → **Blog review** → a post marked
"Hidden by a moderator"
1. The Decision card says "A moderator hid this post (for example, after a report). It isn't public until it's
   restored."
2. Click **Restore**.
3. In the **Restore this post?** dialog, click **Restore**.

**What happens:**
- If the post is published, it's back on the blog. Toast: "Restored — moderators no longer hide this post."
- The writer isn't notified. Audited as `content.status_changed`, with the note "Restored from Blog review".

#### What the writer sees

| Your decision | Writer's notification | In Blog Studio |
| --- | --- | --- |
| Publish | "Your post is live on the club blog!" | "Published on …", **View on the blog** |
| Request changes | "A reviewer suggested changes to your post" | "A reviewer asked for changes" + your note and name |
| Decline | "Your post won't be published this time" | "This post won't be published" + your note |
| Unpublish | "Your post was taken down from the blog" | Changes requested, or a private draft if they asked for it; with your note, if any |
| Edit post | "An editor updated your published post" | The live post shows your edits |
| Hide (from Reports) / Restore | None | "A moderator has hidden this post from the blog" while hidden |

New submissions and takedown requests notify every leader and the Advisor, except the writer:
"A blog post is ready for review" and "An author asked to take down their post".

### Meetings management

Leaders and the Advisor run club meetings: the term list, special meetings, check-in, attendance, agendas, minutes,
reminders and cancellations. Leaders have the same powers as the Advisor here.

#### See the term at a glance

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** (`/admin/meetings`)
1. If there's a meeting today, a dark banner shows "Today", "Happening now" or "Earlier today" (plus " · Check-in
   open"), the time and place, and how many are going and checked in. Its button reads **Open check-in**,
   **Show the code** or **Take attendance**.
2. Four stat cards:
   - **Meetings held** ("of N scheduled");
   - **Average attendance** (per held meeting, with the number of active members);
   - **Next meeting** (date, going and maybe counts; click to open it);
   - **Cancelled** ("Members see these as cancelled").
3. Use the chips **Upcoming** (default), **Past** or **All**, each with a count.
4. Meetings are grouped by month. Each row shows:
   - the date and the title (the long date alone for a regular "Club meeting");
   - the time and place, or the cancel reason;
   - pills: "Cancelled", "Today", "Happening now", "Check-in open", "Special meeting", "Reminder sent";
   - counts: "N going · N maybe", plus "N present" once it has started.
5. Click a row to open the meeting page (`/admin/meetings/<date>`).

#### Add a special meeting

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** (`/admin/meetings`)
1. Click **Add a special meeting**.
2. Fill in the dialog:
   - **Title** (3–100 characters);
   - **Date** (today by default; from 30 days ago to 400 days ahead);
   - **Starts** and **Ends** (5-minute steps; the club's usual times by default);
   - **Location** (2–120 characters; the club's usual place by default).
3. Leave **Send members an in-app notification about it** ticked to tell members, or untick it.
4. Click **Add meeting**.

**What happens:**
- The new meeting's page opens. Toast: "Special meeting added. N members notified."
- If the box was ticked and the meeting hasn't ended, every Member, Student Leader, Alumni and Advisor account except
  yours gets "New special meeting: …". Audited as `meeting.created`.

**Rules & limits:**
- One meeting per date: "There's already a meeting on …. Open it to change the details instead."
- The meeting must end after it starts and last at most 6 hours.
- Places other than the usual venue are shown to members only, never in the public calendar.
- The title and place can't contain flagged language, emails, phone numbers or social handles. Street addresses are
  allowed.
- Up to 10 special meetings per hour.
- Check-in only opens on a meeting's own day, so add a special meeting for today to rehearse check-in.

#### Change a meeting's title, time or place

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a meeting → **Details** card
1. Edit **Title**, **Starts**, **Ends** or **Location**.
2. Click **Save details**.

**What happens:**
- Toast: "Details saved. N members who RSVP'd were told."
- If the time or place changed and the meeting is still ahead, members who RSVP'd "Going" or "Maybe" get "New time for …"
  or "New place for …". A title-only change sends nothing.
- The header shows "Edited by … · …". Audited as `meeting.details_updated`.

**Rules & limits:**
- You can't change the date. To move a meeting, cancel it and add a special meeting on the new day.
- Same length, time and filter rules as special meetings.

#### Write the agenda and minutes

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a meeting → **Agenda & minutes**
1. Write the **Agenda** in Markdown (up to 8,000 characters). Members see it on the meeting page before the meeting.
2. Click **Save agenda**.
3. After the meeting, write the **Minutes** (up to 12,000 characters): a short recap, first names only. Click
   **Save minutes**.

**What happens:**
- Toast: "Agenda saved." or "Minutes saved." Both are members-only and never in the public calendar.
- Saving an empty box clears it. Nobody is notified. Audited as `meeting.agenda_updated` or `meeting.minutes_updated`.

**Rules & limits:**
- Flagged language is refused ("Please reword the agenda — our filter flagged some of its language.").
- Emails, phone numbers and social handles are refused too ("Please remove personal contact details (…) from the
  agenda — every member can read it.").

#### Open check-in for today's meeting

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → today's meeting → **Check-in**
(`/admin/meetings/<date>`)
1. Under **Keep it open for**, choose **15 min** (default), **30 min** or **60 min**.
2. Click **Open check-in**. After an earlier window has closed, the button reads **Open again** and makes a new code.
3. The panel shows "Check-in open", "Closes in mm:ss (at …)", the big 6-character code, and "N of M members checked in".
   It also gives the address where members type the code: `<site>/meetings/check-in`.

**What happens:**
- Toast: "Check-in is open for N minutes." Audited as `meeting.check_in_opened`.
- Members type the code at `/meetings/check-in` or scan the QR code in **Projector view**.
- Each member's first check-in pays 30 XP, once per meeting. It also earns the Present! badge (first
  meeting ever) and the Perfect Attendance badge (every meeting in a month with at least two meetings).

**Rules & limits:**
- Opens only on the meeting's own day, and never for a cancelled meeting. Otherwise the panel explains why: "Check-in
  can open on …. To try it out today, add a special meeting for today." or "This meeting's day has passed, so the code
  can't be reopened. You can still mark attendance by hand below."
- Codes avoid look-alike characters. Typed codes ignore case, spaces and dashes.
- Each member gets 10 code attempts per 10 minutes.
- Opening and closing check-in: 40 actions per 10 minutes.

#### Show the check-in screen on a projector

**Who:** Leader & Admin · **Where:** **Check-in** panel while check-in is open
1. Click **Projector view**. The screen fills the window (and goes fullscreen if the browser allows).
2. It shows:
   - the meeting title and date;
   - **Your code**, very large;
   - a QR code that opens the check-in page with the code filled in;
   - the steps "Scan the QR code, or go to …" and "Enter the code and tap **Check in**";
   - a "Closes in mm:ss" countdown with a progress bar;
   - how many members have checked in (numbers only, never names).
3. Press Esc, or click **Exit**, to leave.

**What happens:**
- The screen refreshes itself every 15 seconds and reads the same in light and dark mode.
- Screen readers hear "Five minutes left to check in.", "One minute left to check in." and "Check-in is closed."
- After closing it says "Check-in is closed" and "Missed it? A club leader can mark you present."

#### Copy the check-in link

**Who:** Leader & Admin · **Where:** **Check-in** panel while check-in is open
1. Click **Copy check-in link**. Toast: "Check-in link copied."
2. Share the link, for example in a slide. It opens `/meetings/check-in?code=…` with the code filled in.

#### Close check-in

**Who:** Leader & Admin · **Where:** **Check-in** panel while check-in is open
1. Click **Close check-in**.
2. In the **Close check-in now?** dialog ("The code stops working right away."), click **Close check-in**.

**What happens:**
- The panel says "Check-in is closed" and how many checked in. Toast: "Check-in closed."
- The window also closes by itself when the timer runs out. Audited as `meeting.check_in_closed`.

#### Take attendance by hand

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a meeting → **Attendance**
1. The summary shows **Present**, **RSVP'd going** and **Members**.
2. Filter with **Everyone**, **Present**, **Not checked in** or **RSVP'd going**. Search with **Find a member** (display
   name or username; a leading @ is ignored).
3. Each row shows the member, their role and a status line:
   - "Checked in with the code · 4:23 PM";
   - "Marked present by … · …";
   - "Not checked in";
   - "Account inactive".
   It also shows their RSVP ("Going", "Maybe", "Can't make it" or "No RSVP").
4. Click **Mark present** for someone who couldn't use the code, or **Mark absent** to undo.

**What happens:**
- **Mark present** gives the same rewards as a code check-in (30 XP, once per meeting, plus badges). The
  member gets "You're marked present for …": "A club leader checked you in. +30 XP — thanks for coming!".
- **Mark absent** removes the record but keeps rewards already earned, and doesn't notify anyone.
- Toasts such as "… is marked present." Audited as `meeting.attendance_marked` or `meeting.attendance_removed`.

**Rules & limits:**
- From the meeting's day on, not before ("You can take attendance from … on."), and never for a cancelled meeting.
- Only active club accounts can be marked present.
- RSVPs and attendance are private to each member and staff; members only see anonymous counts.
- Up to 400 marks per 10 minutes.

#### Send a reminder

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a meeting → **Reminder** card
1. The card shows "N going · N maybe · N can't make it".
2. Click **Send reminder · N**.
3. In the **Send a reminder to N members?** dialog, click **Send reminder**.

**What happens:**
- Active members who RSVP'd "Going" or "Maybe" (not you) get "Reminder: … on … at …" with the time and place. Toast:
  "Reminder sent to N members."
- The card changes to "Reminder sent … One reminder per meeting keeps notifications calm.", and the list shows
  "Reminder sent". Audited as `meeting.reminder_sent`.

**Rules & limits:**
- One reminder per meeting, only before it ends, and never for a cancelled meeting.
- If nobody has RSVP'd "Going" or "Maybe", there's nothing to send.

#### Download attendance or calendar files

**Who:** Leader & Admin · **Where:** Admin console → **Meetings**
1. On a meeting page, click **Attendance CSV** in the header, or **Attendance CSV (no emails)** in the
   **Calendar & export** card.
2. Click **Calendar file for this meeting** for a single-event `.ics` file (`/calendar.ics?date=<date>`).
3. On the term list, **Calendar feed** downloads the club's public calendar (`/calendar.ics`).
4. **Member view** (meeting page header) opens the member page for that meeting.

**What happens:**
- The CSV (`civic-voices-attendance-<date>.csv`) has these columns: Display name, Username, Role, RSVP, Attended, Method,
  Checked in (Pacific time).
- It lists every active member, plus anyone with an RSVP or check-in. It never includes emails.
- Each export is audited as `meeting.attendance_exported`.

**Rules & limits:**
- CSV cells that a spreadsheet would run as a formula (starting with = + - or @) get an apostrophe in front.
- Up to 30 downloads per 10 minutes.
- The public calendar has titles and times only. It names the location only for the usual venue and marks cancelled
  meetings. It never includes agendas, minutes or member data.

#### Cancel a meeting

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a meeting → **Cancel** card
1. Click **Cancel meeting…**.
2. In the **Cancel the … meeting?** dialog, write the **Reason members will see** (3–300 characters).
3. Click **Cancel meeting**, or **Keep meeting** to back out.

**What happens:**
- The meeting stays on the schedule as "Cancelled", with your reason. Open check-in closes. Toast: "Meeting cancelled. N
  members who RSVP'd were notified."
- If it hasn't ended, members who RSVP'd "Going" or "Maybe" get "Cancelled: … on …" with the reason.
- The public calendar marks it cancelled. Audited as `meeting.cancelled`.

**Rules & limits:**
- Blocked once anyone has checked in: "Members already checked in, so this meeting can't be cancelled." If it really
  didn't happen, mark them absent first.
- The reason goes through the same filter as other meeting text.

#### Restore a cancelled meeting

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a cancelled meeting → **Restore** card
1. Click **Restore meeting**.
2. In the **Restore the … meeting?** dialog, click **Restore meeting**.

**What happens:**
- The meeting is back on the schedule. Toast: "Meeting restored. N members notified."
- If it hasn't ended, members who RSVP'd "Going" or "Maybe" get "Back on: … on …". Audited as `meeting.restored`.

#### Delete a special meeting

**Who:** Leader & Admin · **Where:** Admin console → **Meetings** → a special meeting → **Cancel or delete** card
1. Click **Delete special meeting**.
2. The **Delete this special meeting?** dialog shows how many RSVPs and check-ins will go, and says "XP already earned
   stays. This can't be undone."
3. Click **Delete meeting**.

**What happens:**
- You return to the term list with the toast "Special meeting deleted. It's off the schedule and the calendar feed."
- Audited as `meeting.deleted`.

**Rules & limits:** Regular meetings come from the club schedule and can only be cancelled, not deleted.

#### Rules for all meeting tools

- **Leader waiting for parent consent:** can open and close check-in, take attendance, send reminders and restore or
  delete meetings. They can't add special meetings, cancel meetings, or change the title, place, agenda or minutes ("You
  can edit meeting notes once the advisor confirms your parent's permission.").
- **Rate limits:** most edits (details, agenda, minutes, cancel, restore, delete, reminder) allow 120 per 10 minutes.
- **Audit:** every action above is audited with the meeting's date and title.

### Events (organizing)

Plan and run events at `/admin/events`. Each event has the tabs **Details**, **Sign-ups**, **Helpers**, **Check-in** and
**Recap**. Student Leaders can work on each other's events.

**What Student Leaders can't do:** make an event public, publish or restore a public one, or edit it once it's live.
They can still cancel it and run its sign-ups, helpers, check-in and recap. A leader waiting for parent consent can't
publish or write anything (events, roles, recaps, answers), but can run sign-ups, check-in and attendance.

#### Create and publish an event
**Who:** Leader & Admin · **Where:** Admin console → **Events** → **New event** (`/admin/events/new`)
1. Fill in the form: at least **Title**, **Date**, **Starts** and **Ends**. Leave **Spots** empty for no limit.
   **Online room** takes an `https://` link. **Note for families** is for forms to sign, rides, or things to bring.
2. Select **Save draft** or press Ctrl+S. Only organizers can see a draft. **Preview** shows it the way members will.
3. "Before you publish" shows what's missing: a **Summary**, and a place (**Where**) or an online room.
4. Select **Publish**. Untick **Tell every member** if you don't want to notify everyone. Select **Publish event**.

**What happens:** Members see it at once and can sign up. To run an event again, use **Duplicate** under "Manage": it
makes a new draft with the same details and helper roles, without the people, on a later date. Check that date. It copies
what is saved: with unsaved changes it asks first (**Keep editing** or **Duplicate anyway**).

**Rules & limits:** Title: 3–100 characters. Summary: 10–200. Up to 500 spots and 7 days, from 90 days back to 400 days
ahead. Inappropriate language, emails, phone numbers and social media handles are refused. If someone else changed the
event after you opened it, it isn't published: select **Load the latest version**, read it, and publish again.

#### Change, cancel or restore an event
**Who:** Leader & Admin · **Where:** the event → **Details**
1. Change the form and select **Save changes**.
2. To call it off, select **Cancel event** under "Manage", write the **Reason** and select **Cancel event**.
3. To bring it back, select **Restore event**, and again in the dialog. Everyone keeps their spot.

**What happens:** Everyone signed up or waiting is told about a new time or place, a cancellation (with your reason) and
a restore. A newer notice replaces one they haven't read yet. Other changes notify nobody. If you add spots, people move
off the waitlist right away. If a new date falls into the time someone's account is paused, the next person gets the spot.

**Rules & limits:** **Spots** can't go below the people who have one. You can't cancel once someone has checked in. If
someone else saved first, copy your text and select **Load the latest version**. Only drafts can be deleted. After 6
notices to everyone within an hour, Student Leaders have to wait with a new time or place or a restore. Cancelling always
works, and the Advisor never has to wait.

#### Manage sign-ups, the waitlist and helpers
**Who:** Leader & Admin · **Where:** the event → **Sign-ups** or **Helpers**
1. **Give a spot** moves someone off the waitlist. If the event is full, **Add a spot** confirms one more spot for them.
2. **Remove** takes someone off the list, after a confirmation. The first person waiting gets the spot.
3. **Send reminder** sends the time and place to everyone with a spot. You can do this once, and again if the event moves
   to another day.
4. **Download CSV** has names, usernames, sign-ups, helper roles and attendance, never emails. Each download is logged.
5. In **Helpers**, select **Add a role**, fill in **Role**, **What they'll do** and **How many people**, and select
   **Add role**. Members pick a role themselves, or you choose someone with a spot and select **Add**.

**What happens:** People are told when you give them a spot, remove them, or change their helper role. When the Advisor
pauses someone past the start of the event, changes them to Guest or deletes the account, the next person gets the spot.

#### Run check-in, take attendance and write the recap
**Who:** Leader & Admin · **Where:** the event → **Check-in**, then **Recap**
1. On the day of the event, choose **15 min**, **30 min** or **60 min** and select **Open check-in**.
2. **Projector view** fills the screen with the code, a QR code and the time left, never names. Press Esc to leave.
   **Copy check-in link** copies a link with the code filled in, for people who join online.
3. **Close check-in** ends it early. **Open again** makes a new code for people who come late.
4. Under "Attendance", select **Mark present** for anyone who couldn't use the code. People who didn't sign up are under
   **Everyone**. **Mark absent** undoes it and removes their notification, but they keep the XP.
5. Once the event has started, open **Recap**, write what happened, without full names, and select **Post recap**. To
   take it down later, empty the field and select **Take down recap**.

**What happens:** Everyone signed in can read the recap on the event's page, but not the public. Nobody is notified.

**Rules & limits:** Check-in opens only on the event's own days. You can take attendance from the first day on.

#### Answer members' ideas
**Who:** Leader & Admin · **Where:** Admin console → **Events** → **Ideas** (`/admin/events/ideas`)
1. **Approve** puts a waiting idea on the board. **Hide** takes one off. Leaders can't do either with their own ideas.
   Hidden and not approved ideas are under **Hidden** (it appears once there are any). **Put back** returns an idea to
   the list it came from, with its answer.
2. **Plan this event** starts a new event from the idea. Its author is told when you save the draft. The author and the
   voters are told when you publish.
3. **Not this time** asks for **Your answer**. Select **Post answer**: the author is notified, and every member can read
   it. **Open for votes again** takes the answer back.

#### Make an event public (Advisor only)
**Who:** Admin · **Where:** the event → **Details** → "Who can see it"
1. Choose **Public**. Tick **Show the place on the public page** only if anyone may know the place.
2. Check that the texts have no names or room links, then select **Publish** (or **Save changes**).

**What happens:** The event is on `/events`, the home page and the public calendar feed. A Student Leader who wants a
public event saves it as **Members only** and asks the Advisor to switch it.

### Live Quiz hosting

Leaders and the Advisor run live quizzes during meetings. They use published quizzes from the quiz studio, players join
with a PIN, and the host reveals each answer.

#### Create a lobby

**Who:** Leader & Admin · **Where:** **Live Quiz** → **Host a quiz** (`/live/host`)
1. On **Live Quiz**, click **Host a quiz**.
2. In **Choose a published quiz**, pick a quiz. Each one is listed as "Title · N questions", and quizzes without
   questions can't be picked. A card shows its topic, level and description.
3. In **Time for each question**, choose 15, 30, 45 (default), 60, 90 or 120 seconds.
4. Click **Create a lobby**.

**What happens:**
- The host room opens (`/live/<roomId>`) with a six-digit PIN. The room keeps a frozen copy of the quiz, so later edits
  or unpublishing don't change it.
- Audited as `live.created`.

**Rules & limits:**
- If no published quiz has questions yet, the page says "A good quiz starts with a few questions" and offers
  **Open quiz builder**.
- Up to 6 new rooms per 10 minutes.

#### Get players into the lobby

**Who:** Leader & Admin (the room's host) · **Where:** the host room, lobby
1. Show the big PIN on screen, or click **Copy PIN** to share it ("PIN copied. Share it with the people joining this
   quiz.").
2. Players open **Live Quiz**, type the **Room PIN** and click **Join the quiz**. A link like `/live?pin=123456` fills
   in the PIN for them.
3. Watch "N players have joined". Open the "Private host summary · N players" panel to see each player listed as
   "Joined".

**Rules & limits:**
- Up to 100 players. You host; you don't play. Typing your own PIN just reopens your host room.

#### Start the quiz

**Who:** Leader & Admin (the room's host) · **Where:** the host room
1. Click **Start quiz**. It's disabled until at least one player has joined.

**What happens:**
- Question 1 appears for everyone with its timer. Audited as `live.started`.
- New players can't join any more ("This lobby is closed. Existing players can reconnect; new players can join the next
  quiz."). Players who already joined can reconnect at any time.

#### Run each question

**Who:** Leader & Admin (the room's host) · **Where:** the host room
1. The host screen shows "Question N of M", the timer and the question.
   - Choice questions show their choices as A, B, C… with "Choose one answer." or "Select every correct answer.".
   - Short-answer questions say "Players type a short answer on their own devices."
2. Watch "N of M answers received." When time runs out, it adds "Answers are closed. Reveal when you're ready."
3. Click **Reveal answer**. Revealing early also closes answers.
4. Talk through **The answer** (or "An accepted answer"), the explanation and the source.
5. Click **Next question**.

**What happens:**
- The server closes answers at the deadline, even if your connection drops.
- Correct answers earn 500–1,000 points (faster is more); wrong answers earn 0.
- Players see their own result only after you reveal. Audited as `live.revealed` and `live.next_question`.

**Rules & limits:**
- You must reveal before moving on ("Reveal this answer before moving on.").
- If the room changed in another tab, a control is refused ("The room has changed. Refresh before trying that control
  again.").
- Up to 90 host controls per minute.

#### Finish and show results

**Who:** Leader & Admin (the room's host) · **Where:** the host room, after the last reveal
1. Click **Finish & show results**.

**What happens:**
- Everyone sees "A little more confident, together." and **The opt-in podium**.
- The podium shows the top three players who opted in to leaderboards (in their own settings), ranked among themselves,
  with their points. It appears only when the club's leaderboards are on; otherwise it shows "Progress stays private".
- Every player who answered at least one question gets the participation reward once per room (10 XP, within
  daily limits) and the Live Wire badge. The host earns nothing.
- Audited as `live.finished`.

**Rules & limits:**
- You can finish only after revealing the final question. To end earlier, close the room.

#### Close a room early

**Who:** Leader & Admin (the room's host) · **Where:** the host room, any time before the end
1. Click **Close room**.
2. In the **Close this room early?** dialog, click **Close room**.

**What happens:**
- The quiz ends for everyone with no participation rewards. Players see "This room has closed".
- The room can't be restarted. Saved answers stay private. Audited as `live.cancelled`.

#### Use projector mode and fullscreen

**Who:** Leader & Admin (the room's host) · **Where:** the host room
1. Before sharing your screen, click **Projector mode** (`/live/<roomId>?projector=1`).
   - It shows the PIN, the questions, the reveals and the opt-in podium in large text.
   - It hides the "Private host summary": each player's name, @username, correct answers, answered count, revealed
     points and whether they answered this round.
2. Click **Fullscreen** to fill the screen. Press Escape or click **Exit fullscreen** to leave.
3. Click **Exit projector** to get your host controls and summary back.

**Rules & limits:**
- Only the person who created a room can run it or open its projector mode. Neither another leader nor the Advisor can
  take it over.
- If the connection drops, an alert offers **Retry connection** and controls are disabled until the room reconnects.
- Your rooms stay under **Your rooms** on **Live Quiz** ("Return to your host controls").

#### What players see

- **Lobby:** "You're in. Find your thinking space."
- **Each question:** the question and timer. Players choose or type an answer and click **Lock in answer**. Then: "Your
  answer is locked in." Answers can't be changed.
- **After each reveal:** "That's right! +N points." (or an encouraging message) and the explanation.
- **Throughout:** a "Your private progress" panel (Answered, Correct, Revealed points). Only the player and the host
  see these numbers.
- **At the end:** their reward line and the opt-in podium.

### Resource library (staff)

`/admin/resources` lists every resource: **In the library**, **Staff picks**, **Waiting**, **Links to check**,
**Archived**, **Not approved** or **All**. Its source is the **Starter library** that comes with the site, a **Club
pick**, or **Shared by a member**. Everything staff do here is saved in the audit log.

**What Student Leaders can't do with their own items:** approve, turn down, archive, restore or make a staff pick of
something they shared or added, or whose link they changed. Another leader or the Advisor does that. The Advisor can
decide on everything, including their own.

#### Approve what members share
**Who:** Leader & Admin (leaders: not their own) · **Where:** **Resources** → **Waiting**, or **Moderation**
1. Open it from your notification "A resource is waiting for approval", or click **Review** in **Waiting**.
2. Open the link, or read the whole text. Is it free, safe for ages 11 to 17, and what the description says?
3. Click **Approve**. Or click **Don't approve**, add a **Note** for the audit log if you like, and confirm.

**What happens:** The person is told either way, but never sees your note. The first approval earns them the XP. What
you turned down stays in **Not approved**, where you can still approve it. **Hide** in **Moderation** archives it and
tells nobody. If you see "The author changed this after you opened it", the page shows the new version: read it first.

#### Add a club pick or edit a resource
**Who:** Leader & Admin · **Where:** Admin console → **Resources** → **Add a club pick**, or **Edit** on a resource
1. Open the page yourself first. Then fill in the same form as members.
2. Click **Add to the library** (Advisor) or **Send for approval** (Student Leader). When editing: **Save changes**.

**What happens:** Members see "Picked by the club" or "Written by the club", never a name. It earns no XP. The Advisor's
picks and edits apply right away, and so do a Student Leader's wording fixes. A Student Leader's pick, a link they
change and any edit to their own item stay out of the library until someone else approves them. Until then, you can
delete a pick of your own with **View** → **Delete**.

#### Choose staff picks
**Who:** Leader & Admin (leaders: not their own) · **Where:** **In the library**, or a resource's page
1. Click **Staff pick**. Click it again to remove it. The library page shows the newest three or four; **All staff
   picks** there shows every one. A resource that leaves the library stops being a staff pick.

#### Check links
**Who:** Leader & Admin · **Where:** Admin console → **Resources** → **Links to check** (the Overview counts them too)
1. These links were last checked, or approved, at least six months ago. Click the site's name to open one.
2. If it works and is right for our members, click **Mark as checked**. If not, **Edit** the address or **Archive** it.
   Messages from **Tell us about a broken link** go to the **Feedback** inbox, which only the Advisor can open.

#### Archive and restore
**Who:** Leader & Admin (leaders: not their own) · **Where:** **In the library** or **Archived**
1. Click **Archive**, then **Archive** in the dialog. It leaves the library, search, collections and saved lists.
   Nothing is deleted, and the person who shared it isn't told.
2. To bring it back: **Archived** → **Restore** → **Restore**. It returns everywhere, but not as a staff pick.

#### Build a collection
**Who:** Leader & Admin · **Where:** Admin console → **Resources** → **Collections** (`/admin/resources/collections`)
1. Click **New collection**. Fill in **Title** and **What it helps with**, choose a **Picture** and a **Color**, and
   click **Create collection**. It's a draft that members can't see.
2. Under "Add resources", search and click **Add**. Under "Reading order", the arrows move one and × removes it.
3. Check it with **Preview**, then click **Publish**. **Unpublish** makes it a draft again. In the list of collections,
   the arrows set the order on the library page.

**Rules & limits:** 1 to 24 resources. **Delete** → **Delete collection** keeps the resources. Collections that come
with the site can't be deleted, only unpublished. The web address stays the same when you change the title.

### Course studio

Leaders and the Advisor write the courses at `/admin/courses`: courses, lessons and three knowledge checks per lesson. Any
course manager can edit any course. Only the Advisor decides which courses are also on the public website.

#### Create a course

**Who:** Leader & Admin · **Where:** Admin console → **Courses** → **New course** (`/admin/courses/new`)
1. On **Course studio**, click **New course** (or **Create your first course** when the list is empty).
2. Fill in:
   - **Course title** (3–180 characters);
   - **Course address** (the last part of its link, like `public-speaking-101`; filled in from the title for new courses; not
     `notes` or `progress`);
   - **Library position** (1–10,000; lower comes first);
   - **Subject** (Write, Speak or Engage);
   - **Level** (Beginner or Intermediate);
   - **Cover illustration**;
   - **Color tone**;
   - **Short summary** (10–500);
   - **What members will learn** (Markdown, 20–10,000).
3. Under **Sources & further reading**, click **Add source** for each source and fill in "Source N title" and
   "Source N URL". Use the trash button ("Remove source N") to drop one.
4. Click **Create course draft** (or **Cancel**).

**What happens:**
- The course is created as a draft: "Course draft created. Add and publish its lessons next."
- Click **Open your course editor**. Audited as `learn.course_created`.

**Rules & limits:**
- A new course is for members only. If the Advisor puts it on the public website, everyone can read what's on this form.
- Up to 50 sources. Each needs a complete `https://` link.
- Addresses must be unique ("That course address is already in use. Choose another one."). `notes` and `progress` are reserved
  ("That address is already used by another page. Choose another one.").
- Flagged language or contact details are refused, because course content has no moderation queue.
- Up to 40 course-studio changes (saves, publishing and unpublishing) per 10 minutes.
- Leaders waiting for parent consent can't save.
- Courses and lessons can't be deleted; move them to draft instead.

#### Edit a course's details

**Who:** Leader & Admin · **Where:** Admin console → **Courses** → a course (`/admin/courses/<courseId>`)
1. On **Course studio**, click a course (**Open editor**). Each row shows "Published" or "Draft", "Public" or "Members
   only", the subject and position, the summary, and "N published / M lessons · Edited …".
2. Change the fields under **The course at a glance**, then click **Save course details**.

**What happens:**
- The form shows "Course details saved." Saved changes to a published course are visible right away, and on the public
  website too if the course is public.
- Changing the course address changes its link (`/learn/<slug>`, and `/courses/<slug>` for a public course), and old
  links stop working. `notes` and `progress` are reserved.
- Certificates that learners already have keep the old course title. Audited as `learn.course_updated`.

**Rules & limits:** While a course is on the public website, only Ms. Liu can change its details. Leaders see a note at
the top of the editor, and the form is switched off.

#### Add a lesson with its three checks

**Who:** Leader & Admin · **Where:** a course → **Add lesson** (`/admin/courses/<courseId>/lessons/new`)
1. In **The lesson path**, click **Add lesson** (or **Create a lesson**).
2. Fill in:
   - **Lesson title** (3–180 characters);
   - **Lesson address** (filled in from the title for new lessons; unique within the course; not `certificate`);
   - **Position in course** (1–10,000);
   - **Reading + activity minutes** (1–120);
   - **One-sentence summary** (10–500);
   - **Lesson reading & activity** (Markdown, 20–30,000).
3. For each of the three checks:
   - write **Question N**;
   - fill in three choices (A–C), or click **Add fourth choice** for a fourth;
   - select the radio button next to the one correct choice;
   - write **Explanation N**.
4. Click **Create lesson draft**, then **Review & publish your lesson**.

**What happens:**
- The lesson is saved as a draft: "Lesson draft created. Members can't see it until it's published."
- Audited as `learn.lesson_created`.

**Rules & limits:**
- Leaders can add draft lessons to a public course too. Only Ms. Liu can publish them.
- In a public course, everyone can read the whole first lesson, and the title, summary and minutes of the others. Checks
  and answers are never public.
- `certificate` is reserved ("That address is already used by another page. Choose another one.").
- Every lesson has exactly three checks, all single-answer multiple choice.
- Each check has 3 or 4 choices, all different, and exactly one correct answer.
- Each check needs an explanation (up to 2,000 characters). Questions can be up to 1,000 characters and choices up to
  600.

#### Edit a lesson

**Who:** Leader & Admin · **Where:** a course → a lesson (`/admin/courses/<courseId>/lessons/<lessonId>`)
1. Change any field or check, then click **Save lesson & checks**.

**What happens:**
- The form shows "Lesson and knowledge checks saved."
- Each save creates a new edition ("Edition N"). Saved changes to a published lesson are live at once. In a public
  course that includes the public website: the whole text of the first lesson, and the title, summary and minutes of the
  others.
- Learners who already finished keep their original score, feedback and date. Anyone mid-lesson is asked to refresh.
- Audited as `learn.lesson_updated`.

**Rules & limits:** In a public course, only Ms. Liu can edit published lessons. Leaders can still edit drafts.

#### Order courses and lessons

**Who:** Leader & Admin · **Where:** the course and lesson forms
1. Set **Library position** on a course, or **Position in course** on a lesson, then save.

**What happens:**
- Lower numbers come first, and ties are sorted by address. The lesson path numbers each lesson by its position.
- In a public course, the first published lesson is the one everyone can read. If you put another lesson first, that one
  becomes public instead.
- There's no drag-and-drop.

**Rules & limits:** Only Ms. Liu can change the position of a public course and of the published lessons in it.

#### Publish or unpublish a lesson

**Who:** Leader & Admin · **Where:** a lesson → **Publication** panel
1. Save your edits first. The panel only changes the status.
2. Click **Publish lesson**, or **Move lesson to draft**.

**What happens:**
- "Lesson published. It is now visible to members." While the course is still a draft: "Lesson published. It will be
  visible to members once its course is published too." Or "Lesson moved to draft."
- For a public course, the panel and the message also mention the public website.
- Audited as `learn.lesson_published` or `learn.lesson_unpublished`.

**Rules & limits:**
- A draft lesson stays hidden even inside a published course.
- In a public course, only Ms. Liu can publish a lesson. Leaders can always move one to draft.
- The first lesson of a public course is the one everyone can read. If Ms. Liu moves it to draft, everyone can read the
  next one instead. If a leader does, the course also leaves the public website until Ms. Liu puts it back.
- You can't hide the last published lesson of a published course ("This is the only published lesson, and a course can't be
  empty. Open the course and choose “Move course to draft” instead.").
- Moving content to draft never erases learners' progress, notes or certificates.

#### Publish or unpublish a course

**Who:** Leader & Admin · **Where:** a course → **Publication** panel
1. Save your edits first. The panel only changes the status.
2. Click **Publish course**, or **Move course to draft**.

**What happens:**
- Publishing opens the course to members: "Course published. It is now visible to members." or "Course moved to draft.
  It is now hidden from members."
- If **Show on the public website** is on, publishing also shows the course there, and moving it to draft takes it down.
  The panel and the messages say so.
- Audited as `learn.course_published` or `learn.course_unpublished`.

**Rules & limits:**
- A course needs at least one published lesson ("Publish at least one lesson before publishing this course.").
- When **Show on the public website** is on, only Ms. Liu can publish the course. Leaders can always move it to draft.
- Publishing checks the text again for flags.
- Certificates stay valid when a course goes back to draft.

#### Show a course on the public website

**Who:** Admin (leaders see the setting) · **Where:** a course → **Show on the public website**, under **Publication**
1. Read the course details and the first lesson. They mustn't have names or club-only details in them.
2. Turn on **Show on the public website**. It saves at once.
3. Turn it off to take the course down again.

**What happens:**
- "The course is now on the public website." or "The course is no longer on the public website. Members still see it."
  The badge changes to "Public" or "Members only", here and on **Course studio**.
- While it's on, everyone on the internet, search engines included, can see the course on `/courses`: its details and
  sources, the title, summary and minutes of every published lesson, and the whole first lesson. The other lessons, all
  checks and answers, and drafts stay private.
- Audited as `learn.course_listed` or `learn.course_unlisted`.

**Rules & limits:**
- On a draft, the switch takes effect once the course is published.
- Leaders see "Only Ms. Liu can change this."
- While a course is public, only Ms. Liu can change what visitors read: the course details, and editing, ordering or
  publishing its lessons. Leaders can work on draft lessons, and can always take a lesson or the whole course down.
- If someone changed the course after you opened the page, nothing goes public: "The author changed this after you
  opened it. Read the new version, then decide." Select **Show the new version** at the top of the page and read it
  first. The same goes for publishing.
- New courses start as "Members only". The first six courses are public; the four added in December 2026 are "Members only".
- Certificates stay valid either way.

#### Preview a course or lesson

**Who:** Leader & Admin · **Where:** **Preview course** (course editor) or **Preview lesson** (lesson editor)
1. Click **Preview course** or **Preview lesson**. The member page opens, even for drafts.
2. Drafts show "Staff preview · This course is a draft. Members cannot see or complete it." or "Staff preview · This
   draft is hidden from members. Previewing does not grant progress or rewards."

**Rules & limits:** Staff can't complete a draft lesson. The studio never shows any learner's answers or scores.

#### How members see it

- **Courses** (`/learn`) lists published courses in **Library position** order, with subject filters. Visitors see the
  public ones on `/courses`.
- A course page lists its published lessons in order.
- Each lesson ends with **Check your understanding**: three questions and **Complete lesson & see feedback**. The
  correct answers and explanations appear only after all three are answered. Trying all three finishes the lesson, even
  with wrong answers.
- **Rewards:**
  - a first lesson completion: 20 XP;
  - finishing a course: 100 XP and a certificate;
  - badges: First Steps, Course Graduate and Lifelong Learner.
- Guests and members waiting for parent consent can learn too. Guests get certificates, but no XP or badges.
- Learners can keep private notes next to each lesson. Staff can't read them.

### Quiz studio

Leaders and the Advisor build the quizzes used in Practice, the daily challenge and Live Quiz. Both roles have the same
powers, and any quiz manager can edit any quiz.

#### Create a quiz

**Who:** Leader & Admin · **Where:** Admin console → **Quizzes** → **Create quiz** (`/admin/quizzes/new`)
1. On **Quiz studio**, click **Create quiz** (or **Create a quiz** when the list is empty). Each existing quiz shows its
   topic, question count and "Published" or "Draft".
2. Fill in:
   - **Title** (3–150 characters);
   - **Quiz address** (the last part of its link, shown as `/practice/<address>`; filled in from the title for new quizzes);
   - **Short description** (10–1,000);
   - **Topic** (Civics, Community & service, Writing, Media literacy or Speaking);
   - **Level** (Getting started, Building confidence or A little stretch);
   - **Illustration**.
3. Tick **Make this quiz available to members** to publish it, or leave it unticked to save a private staff draft.
4. Add questions (next section), then click **Save quiz**.

**What happens:**
- The quiz's edit page opens. (Later changes show "Quiz published." or "Draft saved.")
- Audited as `practice.quiz_created`.

**Rules & limits:**
- Before saving, the form checks every field and names the first problem, for example "Question 2: Explain the
  answer."
- Quiz addresses must be unique ("That quiz address is already in use. Choose another one.").
- Flagged language or contact details are refused ("Remove personal contact details or flagged language before saving
  this quiz.").
- Up to 30 saves per 10 minutes.
- A leader waiting for parent consent sees "Your account can view quiz details, but cannot edit club content yet. Ask the
  advisor to confirm your permission." and gets no **Create quiz** button.
- Quizzes can't be deleted; unpublish them instead.

#### Add, arrange and write questions

**Who:** Leader & Admin · **Where:** the quiz form, **Questions (N)**
1. Click **Add question** below the last one (up to 30). The new question opens, ready to type. Use the arrow buttons ("Move question N up" / "Move question N down") to reorder.
   Use the trash button ("Remove question N") to delete one; a quiz needs at least one.
2. Choose the **Question type**:
   - **Choose one**: fill in "Choice N text" for 2–8 choices (**Add a choice**; trash to remove). Select the one correct
     choice with its radio button.
   - **Choose all that apply**: same choices. Tick every correct choice (at least one). Players must pick exactly the
     correct set.
   - **True or false**: set the **Correct answer** to True or False.
   - **Short answer**: fill in the **Expected answer** (up to 300 characters). Optionally add **Other accepted answers**,
     one per line, up to 20. Matching ignores capitalization, extra spaces and a final period, question mark or
     exclamation mark.
3. Write the **Question** (3–1,200 characters).
4. Write **Explain the answer** (required, up to 2,000).
5. Optionally add a **Source link (for factual claims)** (an `https://` link).

**What happens:**
- Changing the question type resets its choices and answer but keeps the question, explanation and source.

#### Publish, unpublish or edit a quiz

**Who:** Leader & Admin · **Where:** Admin console → **Quizzes** → a quiz (`/admin/quizzes/<quizId>`)
1. The edit page says "Published quiz" or "Staff draft". A published quiz has **View published quiz**.
2. Change anything, tick or untick **Make this quiz available to members**, and click **Save quiz**.

**What happens:**
- "Quiz published." or "Draft saved." Audited as `practice.quiz_updated`.
- Practice runs keep the questions they started with: "Editing a quiz does not change answers or scores already saved in
  someone's practice run." Changes apply to new practice runs and new live rooms.
- Unpublishing removes the quiz from the library and the Live Quiz picker. Unfinished runs of it can't continue
  ("This quiz is no longer available. Choose another from the library."). Finished runs stay in members' private
  history.

#### Where quizzes are used

- **Practice** (`/practice`): published quizzes appear in the library. Members click **Start practice**, answer one
  question at a time with **Check my answer**, and see the explanation and source after each answer.
- **Rewards:** finishing a quiz pays 5–30 XP (by score); a perfect run adds 10 XP.
- **Daily challenge** (`/practice/daily`): one published quiz is picked each club day (Pacific time). The pick doesn't
  change that day, even if more quizzes are published. Members click **Take today's challenge**; the first finish that
  day adds 15 XP.
- **Live Quiz:** published quizzes with at least one question appear in **Choose a published quiz**. Each room keeps a
  frozen copy.
- **Answer keys:** members never see one before answering, and there's no public score list.

---

## Part 4 — Advisor / Admin: admin-only tools

Everything in this part needs the **Advisor / Admin** role. Student Leaders use the same Admin console for moderation,
reports, blog review, meetings, courses and quizzes (Part 3), but the pages below are for the Advisor only. The sidebar
hides them from leaders. A leader who opens one of these links anyway sees **This page is for the club advisor** with a
**Back to the console** button, and no data is loaded. Members and guests who open `/admin` are sent back to My Hub.

### Admin account basics

The Advisor account (username `admin` in production) manages members, invites, settings, the audit log, member
feedback and volunteer hours. Keep its password private, and add a second trusted adult as a backup admin.

#### Sign in as the Advisor

**Who:** Admin · **Where:** `/login`

1. Open `/login` (**Welcome back**).
2. Enter `admin` in **Username** and your password in **Password**, then select **Sign in**.
3. You land on My Hub (`/hub`), or on the page you were trying to open.
4. Select **Admin console** in the left sidebar or in the avatar menu (top right). It opens `/admin`.

**What happens:** The console has its own dark sidebar with four groups:

- **Console**: **Overview**, **Insights**, **Announcements**, **Feedback**
- **Learn**: **Classes**, **Courses**, **Quizzes**
- **Community**: **Moderation**, **Reports**, **Blog review**, **Resources**
- **Club**: **Meetings**, **Events**, **Volunteer hours**, **Members**, **Invites**, **Settings**, **Audit log**

**Back to My Hub** (sidebar) and **My Hub** (top bar) return to the members area. Admin notifications (new members,
consent requests, new feedback, new volunteer hours) arrive in the bell of the members area and at `/hub/notifications`;
the console's top bar has no bell.

**Rules & limits:**
- The password is never written in the repository or in this guide. The first password, set at the first deployment,
  is stored only on the owner's PC in `C:\Users\xiangz\.civic-voices\azure-params.json`, under the key
  `parameters.seedAdminPassword.value`. If you changed it on the site, use the new one: deployments create the admin
  account only when no admin exists, so they never reset its password.
- Sign-in protection: 10 failed tries for one username from one network within 10 minutes (or 50 from one network)
  block sign-in for a while: "Too many failed sign-in attempts. Please wait N minutes and try again." After 5 failures,
  each try is also slowed down a little.
- You stay signed in as long as you open a members' page at least once in 30 days.
- Production has no demo accounts. To try something as a member, sign up a test account with an invite, then delete it
  in **Members**.

#### Change the admin password

**Who:** Admin (everyone can change their own) · **Where:** `/hub/settings` → **Password**, or `/change-password`

1. Open the avatar menu (top right) and choose **Settings** (`/hub/settings`). In the **Password** section, select
   **Change password**. Shortcuts: open `/change-password` directly, or in **Members** open your own row's menu and
   choose **Change my password**.
2. On **Change your password**, fill in **Current password**, **New password** and **Type it again**.
3. Select **Save new password**.

**What happens:** My Hub opens with "Your password was updated". You stay signed in on this device and are signed out
everywhere else. The audit log records "Changed their password".

**Rules & limits:**
- The new password needs 8–100 characters and must differ from the current one; both new entries must match.
- 10 tries per 15 minutes.
- There's no self-service reset: the sign-in page only says "Forgot it? Ask the club advisor to reset it — we never use
  email." Admins reset other people's passwords in **Members**, but nobody can reset their own there. If the only admin
  forgets the password, the integrator has to fix it in the database. That's one more reason to add a second admin.

#### Add a second admin

**Who:** Admin · **Where:** **Invites** (`/admin/invites`), then **Members** (`/admin/users`)

Why: a second Advisor can give you a temporary password if you forget yours, can approve volunteer hours you log
yourself (nobody can approve their own), and can run the club while you're away. Give this role to trusted adults only.

1. In **Invites**, under **Who is it for?** choose **Student member**. Set **How many people can use it?** to **1**,
   pick a short **Expires after** such as **1 week**, optionally add a **Private note** ("Second advisor"), and select
   **Create invite**.
2. Send the adult the code or the link (**Copy code** / **Copy link**), or print the card.
3. They sign up at `/signup`: the invite code, a **Display name**, a **Username**, a **Password**, **Grade** set to
   **Adult / alumni**, the guidelines checkbox, then **Join Civic Voices**. They start as a Member.
4. In **Members**, search for them, open their actions menu (⋯) and choose **Change role…**.
5. Select **Advisor / Admin**. A warning appears: "Advisor access is powerful. … Students should be Student Leaders
   instead."
6. Select **Save role**.

**What happens:** "<Name> is now Advisor / Admin." They get a notification, "You're now: Advisor / Admin", and see
**Admin console** from their next page load. The audit log records "Changed @username's role from Member to
Advisor / Admin".

**Rules & limits:**
- Invites can't create admins. **Who is it for?** offers only Student member, Student Leader, Alumni and Guest, and the
  server refuses anything else. If an admin-role invite ever existed, it would still sign up as Member.
- A **Student Leader** invite works too, but the person has leader powers until you change the role.

#### Know the account safeguards

**Who:** Admin · **Where:** **Members** (`/admin/users`)

These rules make sure the club can't be locked out of its own console:
- Your own row's menu only offers **Edit name & grade…**, **Change my password** and **View activity**. There's no
  **Change role…**, **Parent consent…**, **Reset password…**, **Pause account…** or **Delete account…** for yourself.
  The server also refuses to change your own role, pause you or delete you: "You can't change your own role.", "You
  can't pause your own account.", "You can't delete your own account here."
- The last active admin can't be demoted or deleted ("Civic Voices needs at least one advisor/admin account.") or
  paused ("Civic Voices needs at least one active advisor/admin account."). Paused admins don't count as active.
- After a password reset, an admin can't change anything in the console until they choose a new password ("Please
  change your password before making changes."). Every page sends them to `/change-password` first.

### Overview (`/admin`)

The console's home page: what needs you today, the next meeting, key numbers, shortcuts and the latest changes.
Student Leaders see a smaller version (last task in this section).

#### Work through "Needs your attention"

**Who:** Admin (leaders see some rows) · **Where:** Admin console → **Overview** (`/admin`)

1. Open **Overview**. The header greets you ("Good morning, <name>") and has a **Create an invite** button.
2. Read the **Needs your attention** card. Its corner counts the rows ("N things").
3. Select a row to go straight to the page that handles it. On wider screens each row also shows its action word.

Rows appear only when they apply, in this order:

| Row | Appears when | Action → page | Leaders see it |
| --- | --- | --- | --- |
| "You teach today: …" | You teach a class session later today or right now | **Open** → that session | ✓ |
| "N pieces of class work to grade" | Work is turned in for classes you teach | **Grade** → the class, or `/admin/classes` | ✓ |
| "N feedback messages waiting for a reply" | An open feedback item has no team reply yet, or the member wrote again after the last one | **Reply** → `/admin/feedback?view=needs-reply` | — |
| "N posts waiting for approval" | Items wait in the moderation queue | **Review** → `/admin/moderation` | ✓ |
| "N open reports" | Reports are open | **Look** → `/admin/reports` | ✓ |
| "N blog takedown requests" | A writer asked to take a published post down | **Unpublish** → `/admin/blog?status=published` | ✓ |
| "N members waiting for parent consent" | Under-13 members are **Waiting for parent** | **Confirm** → `/admin/users?consent=pending` | — |
| "N blog posts waiting for review" | Posts are in review that you're allowed to decide | **Review** → `/admin/blog` | ✓ |
| "N volunteer logs to approve" | Volunteer hours are pending (the row shows the total hours) | **Approve** → `/admin/volunteer` | — |
| "Sign-ups are paused" | **Sign-ups with invite codes** is switched off | **Open** → `/admin/settings#switches` | — |
| "No active invite codes" | Nobody but advisors has an account, sign-ups are open, and no invite can be used | **Create** → `/admin/invites#create` | — |
| "N library links to check" | Nobody has checked a library link for a long time | **Check** → `/admin/resources?view=check` | ✓ |
| "N event ideas without an answer" | Members' event ideas are still open | **Answer** → `/admin/events/ideas` | ✓ |

**What happens:** The feedback row also says how many items are brand new. When nothing is waiting, the card says
"You're all caught up. Nothing is waiting for review, and no one needs anything from you right now."

#### Check the next meeting

**Who:** Admin, Student Leaders · **Where:** **Overview** → the dark meeting card

1. Read the card: **Next meeting** (or **Happening now**), the date, a countdown ("Today", "Tomorrow", "In N days"),
   **Check-in open** while check-in runs, the meeting's own title if it has one, the time, the place, and "N going · N
   checked in".
2. Select the link at the bottom: **Show the check-in code** or **Open check-in** on meeting day, **Meeting tools**
   on other days.

**What happens:** The link opens that meeting in **Meetings** (Part 3). With no upcoming meeting, the card says "Nothing
else is scheduled" and links to **Meeting tools**. If no meetings exist yet (or they can't be loaded), the card falls
back to the club schedule, and after the last date it says "The term has wrapped up".

#### Use the numbers, shortcuts and recent activity

**Who:** Admin · **Where:** **Overview**, below the attention card

1. **At a glance** has four cards, each a link: **Members** (all accounts, with "+N this week" or "No new members this
   week"), **Active invites** (codes that still work), **To review** (items in the moderation queue) and
   **Open reports** (confidential reports from members).
2. **Quick actions** are shortcuts: **Post an announcement**, **Start a class**, **Plan an event**, **Create an invite**,
   **Review posts** (Moderation) and **Confirm parent consent** (Members filtered to waiting members).
3. To reach one person fast, type a name or username in the box under "Reset a password, change a role, or confirm
   consent:" and select **Find**. It opens **Members** already searched (up to 60 characters).
4. **Who's here** shows the total ("N accounts", plus "N paused" if any) and a bar split by role. Select the number next
   to **Members**, **Leaders**, **Alumni**, **Guests** or **Advisors** to open **Members** filtered to that role.
5. **Recent activity** shows the six newest audit-log entries, worded as in the **Audit log**. Select
   **Full audit log** to see everything.

#### Know what Student Leaders see on the Overview

**Who:** Student Leaders · **Where:** `/admin`

- The greeting line says "Thanks for helping keep Civic Voices kind and safe." The header button is **Review posts**.
- **Needs your attention** lists only their own teaching, the moderation queue, reports, blog takedown, blog review,
  library and event idea rows.
- The meeting card and its link are the same as yours (leaders manage meetings).
- **At a glance** shows only **To review** and **Open reports**.
- **Quick actions** are **Post an announcement**, **Start a class**, **Plan an event**, **Review posts** and **Check
  reports**. There's no member search, no **Who's here** and no **Recent activity**.

### Insights (`/admin/insights`)

How the club is doing, in totals. No student is named on this page.

#### Read the trends

**Who:** Admin · **Where:** Admin console → **Insights** (`/admin/insights`)

1. Choose a period: **Last 4 weeks**, **Last 12 weeks** or **Last 6 months**.
2. **Participation**: active members per week (anyone who earned XP that week) and meeting attendance next to RSVPs.
3. **Learning**: lessons finished per week, quizzes taken with the average score, and how many members started and finished
   each course.
4. **Classes**: active classes, attendance, assignments turned in and work waiting for a grade.
5. **Events and community**: events held, questions asked and answered, the typical wait for an answer, discussions, blog
   posts and approved service hours.

#### Download the member report

**Who:** Admin · **Where:** **Insights** → **Member report (CSV)**

1. Select **Member report (CSV)**. It downloads `civic-voices-members-<date>.csv`, one row per active member with all-time
   totals: meetings, class sessions and events attended, assignments turned in, lessons and courses finished, and approved
   service hours.

**Rules & limits:** It never contains emails, scores or anything a member wrote. Every download is recorded in the audit log
("Downloaded the member report"), up to 10 per 10 minutes. Keep the file as carefully as any student record.

### Members (`/admin/users`)

Everyone with an account. Find people, confirm parent consent, change roles, fix names, reset passwords, and pause or
delete accounts. There are no email addresses here: the site never asks for one.

#### Find a member

**Who:** Admin · **Where:** Admin console → **Members** (`/admin/users`)

1. Pick a quick view at the top: **Everyone**, **Waiting for consent**, **Student leaders**, **Guests** or **Paused**.
   Each chip shows a count.
2. Or type in the search box ("Search by name or username"). The list updates as you type. The × button
   (**Clear search**) empties the box.
3. Narrow the list with the drop-downs: role (**All roles**, or one role), parent consent (**Any consent**,
   **Waiting for parent**, **Parent confirmed**, **Not needed**) and account status (**Any status**, **Active**,
   **Paused**).
4. Sort with **Newest first** (the default), **Oldest first** or **Name A–Z**.
5. **Clear filters** resets the search and the filters but keeps the sort. **Previous** and **Next** move between pages.

**What happens:** A line above the list says how many members match. The filters live in the address bar, so you can
bookmark a view. When someone is waiting for consent, a yellow note at the top says "N members are waiting for parent
consent. They can read and learn, but can't post until you confirm it." with a **Review them** button. If a page
comes up empty because the list got shorter, select **Go to the first page**.

**Rules & limits:** Search matches display names and usernames, up to 60 characters. 25 members per page. The
**Invite members** button (top right) opens **Invites**.

#### Read the members list

**Who:** Admin · **Where:** **Members**

1. On a computer the list is a table:
   - **Member**: avatar, display name, @username, a **You** tag on your own row, the grade ("Grade 8", "Adult" or "No
     grade"), "under 13" when that applies, and the join date.
   - **Role**: Advisor, Student Leader, Member, Alumni or Guest.
   - **Parent consent**: **Waiting for parent** (with a **Confirm consent** button), **Parent confirmed** or
     **Not needed**.
   - **Account**: **Active**; **Temp password** (they must choose a new password at their next sign-in); or **Paused**,
     with "until <date and time>" for a timed pause. Paused rows are tinted red.
   - **Last seen** (widest screens only): roughly when they last used the site. "Not signed in" means they have no
     active session; signing out, a password reset and a pause all end sessions.
   - The ⋯ button (**Actions for <name>**) opens the row menu used in the tasks below. Its **View activity** item
     opens the **Audit log** filtered to that member (see "See everything about one member").
2. On phones and tablets each member is a card with the same facts, plus a full-width **Confirm consent** button when
   needed.

#### Change a member's role

**Who:** Admin · **Where:** **Members** → ⋯ → **Change role…**

1. Open the member's ⋯ menu and choose **Change role…**.
2. In **Change <name>'s role** ("Roles decide what someone can do in Civic Voices."), pick a role. The current one is
   tagged **Current**.
   - **Member**: "Joins classes and events, learns, writes, and posts (with moderation)."
   - **Student Leader**: "Everything a member does, plus teaching classes, posting announcements to members,
     planning events, moderating, and running meetings."
   - **Alumni**: "The same as a member, for students who have graduated."
   - **Guest**: "For parents and guest speakers: reads, learns, and practices. Can't join classes, sign up, post, or earn rewards."
   - **Advisor / Admin**: "Advisor access: members, invites, settings, and the audit log. Give this to trusted adults
     only." Picking it shows the "Advisor access is powerful." warning.
3. Select **Save role**. It stays disabled until you pick a different role.

**What happens:** "<Name> is now <role>." The member gets a notification, "You're now: <role>" ("Your role in Civic
Voices was updated by the advisor."). The change applies from their next page load: a new leader gets **Admin console**,
a former leader loses it. Audit: "Changed @username's role from Member to Student Leader".
Changing someone to **Guest** hides their classes (they come back if you change the role again) and gives their event spots
to the next people in line. A former leader's scheduled announcements become drafts, and you're told.

**Rules & limits:**
- Not available on your own row. The last active admin can't be demoted.
- Up to 60 member changes per minute (role, consent, name and grade, pause, unpause); after that: "That's a lot of
  changes at once — please wait Ns and try again."

#### Confirm parent consent (one tap)

**Who:** Admin · **Where:** **Members** → **Parent consent** column

1. Find the member: the **Waiting for consent** chip, the Overview row, or **Confirm parent consent** in Quick actions.
2. Select **Confirm consent** in their row (or on their card).
3. In **Confirm parent consent?** select **Yes, consent received**.

**What happens:** "Parent consent confirmed — <Name> can post now." The member gets a notification, "You're all set to
post!" ("Your parent's permission was confirmed. Jump into the forum, Q&A, and more."). Their banner "Posting unlocks
after your advisor confirms parent permission." goes away, and they can post (still moderated), write for the blog and
send feedback. Audit: "Confirmed parent consent for @username".

**Rules & limits:** Confirm only after a parent or guardian has said yes in writing (an email or a signed note). The site
has no parent contact details, so collect permission offline.

#### Set parent consent to any status

**Who:** Admin · **Where:** **Members** → ⋯ → **Parent consent…**

1. Open the ⋯ menu and choose **Parent consent…**.
2. The **Parent consent** dialog shows the current status. Choose one:
   - **Parent confirmed**: "Their parent or guardian said yes. They can post (posts are still moderated)."
   - **Waiting for parent**: "They can read and learn, but can't post yet."
   - **Not needed**: "Only for members who are 13 or older."
3. Select **Save**. It stays disabled until your choice differs from the current status.

**What happens:**
- **Parent confirmed**: the same as the one-tap confirm, including the notification.
- **Waiting for parent**: "<Name> is waiting for parent consent again (posting is paused)." No notification. Posting,
  blog writing and feedback are blocked again, and their banner comes back. Announcements they had scheduled become
  drafts again, and you get a notification with a link to them.
- **Not needed**: "<Name> doesn't need a parent's permission." No notification.
- Each change is audited: "Confirmed parent consent for…", "Set @username's parent consent back to “waiting”" or
  "Marked parent consent as not needed for…".

**Rules & limits:** Not available on your own row. The "under 13" age group itself can't be edited here.

#### Fix a display name or grade

**Who:** Admin · **Where:** **Members** → ⋯ → **Edit name & grade…**

1. Open the ⋯ menu and choose **Edit name & grade…**.
2. In **Edit name & grade**, change the **Display name** ("First name + last initial, like “Maya R.”") and/or the
   **Grade** (**Adult / alumni (no grade)**, or **Grade 6** to **Grade 12**).
3. Select **Save changes**.

**What happens:** "Saved <Name>'s profile." The new name shows everywhere right away. The member isn't notified. Audit:
"Updated @username's profile" with the new values, for example "display name → “Maya R.” · grade → 7".

**Rules & limits:**
- Display names need 2–40 characters and at least one letter, with no email address, phone number or link. The word
  filter rejects unfriendly names: "Please choose a different display name — keep it friendly and free of personal
  info."
- Usernames can't be changed.
- This one also works on your own row.

#### Reset a forgotten password

**Who:** Admin · **Where:** **Members** → ⋯ → **Reset password…**

1. Open the member's ⋯ menu and choose **Reset password…**.
2. **Reset password?** explains what will happen: they'll be signed out on every device, you'll get a temporary
   password that's shown once, and they'll choose a new password at their next sign-in. Select **Reset password**.
3. **Temporary password for <Name>** shows their **Username** and the **Temporary password**: three words and three
   digits, like `maple-otter-river-482`. Select **Copy password** if you want it on the clipboard.
4. Give it to them in person, then select **Done**.

**What happens:** They're signed out everywhere, and their **Account** column shows **Temp password**. When they sign in
with it, they land on **Choose a new password**. They enter the **Temporary password**, a **New password** and
**Type it again**, then select **Save new password**. Until they do, every page sends them back there (under "Not you?"
they can **Sign out**). Afterwards they land in My Hub. Audit: "Reset @username's password" ("A temporary password was
issued; they choose a new one at next sign-in."). The password itself is never logged or stored in plain text.

**Rules & limits:**
- The temporary password is shown only once. Clicking outside the dialog doesn't close it; **Done** closes it and
  forgets the password. If it gets lost, reset again.
- 15 resets per 10 minutes.
- Not on your own row: use **Change my password** there.

#### Pause or unpause an account

**Who:** Admin · **Where:** **Members** → ⋯ → **Pause account…** / **Unpause account…**

1. Open the ⋯ menu and choose **Pause account…**.
2. In **Pause this account?** choose **How long?**: **Until I unpause it** (the default), **1 day**, **3 days**,
   **1 week**, **2 weeks** or **30 days**.
3. Optionally fill in **Reason**, a short private note for the audit log. Only advisors see it, so don't include
   personal information.
4. Select **Pause account**.
5. To end a pause early, find the member (the **Paused** quick view lists them), open the ⋯ menu, choose
   **Unpause account…** (it replaces **Pause account…**), and select **Unpause** in **Unpause this account?**.

**What happens:**
- Pause: "<Name>'s account is paused for 3 days. They've been signed out." (No "for …" when it lasts until you
  unpause it.) They're signed out on every device at once, and signing in shows "This account is paused. Please talk to
  the club advisor." Their posts and progress stay, and they aren't notified. Their row shows **Paused**, with
  "until <date and time>" for a timed pause. A timed pause ends by itself: their next sign-in after that time works.
  Audit: "Paused @username's account for 3 days" with "Reason: …".
- Spots at events that start during the pause go to the next person in line. Announcements they had scheduled become
  drafts again, and you get a notification with a link to them.
- Unpause: "<Name> can sign in again." They can sign in right away and aren't notified. Audit: "Unpaused @username's
  account".

**Rules & limits:** The reason can be up to 300 characters. You can't pause yourself or the last active admin.

#### Delete an account

**Who:** Admin · **Where:** **Members** → ⋯ → **Delete account…**

1. Open the ⋯ menu and choose **Delete account…**.
2. Read **Delete this account forever?**: "This can't be undone. Their profile, posts, class work, progress, certificates,
   and volunteer hours are deleted. Discussions and questions they started go together with everyone's replies and answers."
   Classes, courses, quizzes, events and announcements they made stay; for a leader it reminds you to add another teacher to
   their class first. "Reports they filed are kept without their name, and the audit log keeps a record that you deleted the
   account." It also suggests: "Just need a break? Pause the account instead."
3. Type their username in the **Type <username> to confirm** box. Capital letters and a leading @ don't matter.
4. Select **Delete account**. It stays disabled until the username matches.

**What happens:** "<Name>'s account and everything it owned were deleted." Their feedback conversations and volunteer
logs go too. Their event spots go to the next person in line, and announcements they had scheduled become drafts again.
Audit: "Deleted the account of <Name> (@username)". In older audit entries they made, the person now shows
as "A deleted account".

**Rules & limits:**
- Permanent. There's no undo.
- You can't delete yourself or the last active admin.
- 10 deletions per 10 minutes.
- Use it to remove test accounts in production.

### Invites (`/admin/invites`)

Joining is invite-only: every new account needs a code. Create one code per student or one shared code for a group,
print a QR card, and revoke codes that shouldn't be used anymore.

#### Create an invite code

**Who:** Admin · **Where:** Admin console → **Invites** (`/admin/invites`) → **Create an invite**

1. Under **Who is it for?** pick one:
   - **Student member**: "Joins classes and events, learns, writes, and posts (with moderation)."
   - **Student Leader**: "Everything a member does, plus teaching classes, posting announcements to members,
     planning events, moderating, and running meetings."
   - **Alumni**: "The same as a member, for students who have graduated."
   - **Guest (parent or speaker)**: "For parents and guest speakers: reads, learns, and practices. Can't join classes, sign up, post,
     or earn rewards."
2. Under **How many people can use it?** type a number, or tap a quick pick: **1**, **5**, **10** or **30**. Use 1 for
   one student, or more to share one code with a group.
3. Choose **Expires after**: **1 week**, **30 days** (the default), **90 days**, **6 months** or **Never**.
4. Optionally add a **Private note**, such as "Spring cohort". Only advisors see it; it reminds you who the code was for.
5. Select **Create invite**. The form turns into **Invite ready**, with a summary such as "Member invite · single use ·
   expires in 30 days".
6. Select **Copy code** next to **Invite code**, or **Copy link** next to **Sign-up link** (`…/signup?code=…`), and
   paste it into your message to the student or family. **Create another** starts a fresh form.

**What happens:** A toast says "Invite code copied." or "Sign-up link copied.", and the button briefly reads **Copied**
(if the browser blocks copying: "Couldn't copy automatically — select the text and copy it instead."). The code joins
the list below. Audit: "Created a Member invite CIVIC-7KQ2-••••" with "1 use · expires in 30 days".

**Rules & limits:**
- 1–500 uses per code. The note can be up to 200 characters.
- Codes look like `CIVIC-7KQ2-M9XP` and skip look-alike characters (0, O, 1, I, L).
- The full code shows in **Invite ready** once. After that the list hides part of it, but you can still reveal or copy
  an active code there, and it's always printed on the card.
- While sign-ups are paused, **Create invite** is disabled ("Sign-ups are paused — reopen them in Settings first."), and
  a banner at the top of the page offers **Open settings**.
- Up to 40 invite creations and revocations per 10 minutes.
- Invites can't make admins (see "Add a second admin").

#### Print the QR invite card

**Who:** Admin · **Where:** **Invites** → **Print invite card** or **Print card** → `/admin/invites/<id>/card`

1. Select **Print invite card** in the **Invite ready** panel, or **Print card** on an active invite in the list.
2. On **Invite card**, choose a layout: **1 large card**, **4 per page** or **8 per page**.
3. Select **Print card** (one card) or **Print sheet** (4 or 8 cards), then print from the browser's dialog.
4. Cut along the dashed edges and hand the cards out. The **Invites** breadcrumb takes you back.

**What happens:** Each card says "You're invited" and "Join Civic Voices", and shows the QR code, three steps (scan or go
to `<site>/signup`, enter the code, pick a username and a "first name + last initial" display name), the full code, the
meeting day, time and place, "Use by <date>" (or "No expiry date"), and "We never ask for your email or a photo."
Member cards say "Invitation"; leader, alumni and guest cards name the role. The 8-per-page card is a compact version.
Scanning the QR code opens sign-up with the code already filled in. The console's sidebar and top bar don't print.

**Rules & limits:** Letter paper, portrait. Cards print well in black and white; card stock makes them sturdier. If the
invite is no longer active, the page warns "This invite can't be used anymore — printed cards won't work." The page
address uses the invite's id, never its code.

#### Browse invites and reuse an active code

**Who:** Admin · **Where:** **Invites** → **Invite codes**

1. Use the chips: **Active** (the default: codes that still work) or **All** (also used up, expired and revoked ones).
   Each chip shows a count.
2. Read each invite: the code, partly hidden (`CIVIC-7KQ2-••••`); its status (**Active**, **Used up**, **Expired** or
   **Revoked**); a role badge if it isn't a member code; its uses ("Single use", "Used", or "3 of 30 used" with a small
   bar); its expiry ("Expires in 12 days", "Expires within a day", "Never expires", "Expired <date>", "Revoked <date>"
   or "Every use has been taken"); your private note; and "Created <date> by <name>".
3. On an active invite, select the eye icon (**Show invite code**) to show the full code, and again
   (**Hide invite code**) to hide it. The copy icon (**Copy invite code**) copies the code, **Copy link** copies the
   sign-up link, and **Print card** opens the printable card.

**What happens:** Toasts confirm "Invite code copied." or "Sign-up link copied.". Codes start masked so the page is safe
to show on a projector.

**Rules & limits:** The list shows the 200 newest invites. Inactive codes stay masked and have no buttons.

#### Revoke an invite

**Who:** Admin · **Where:** **Invites** → **Invite codes** → **Revoke**

1. On an active invite, select **Revoke**.
2. **Revoke CIVIC-7KQ2-••••?** explains the effect. If nobody has used it: "Printed cards with it will stop working." If
   someone has: "The accounts already created with it stay active."
3. Select **Revoke invite** (or **Cancel**).

**What happens:** "Invite revoked. Accounts already created with it stay active." The invite moves to the **All** view
as **Revoked**. Anyone who tries the code sees "That invite code is no longer active. Ask Ms. Liu for a new one." Audit: "Revoked invite CIVIC-7KQ2-••••".

**Rules & limits:** There's no un-revoke; create a new invite instead.

#### Know what happens when someone signs up with a code

**Who:** The person joining (you hand out the code) · **Where:** `/signup`

1. They scan the QR code or open the link, and the **Invite code** field is already filled in. Typing the code at
   `/signup` works too: spaces, missing dashes and lowercase letters are fixed automatically.
2. They fill in the rest of the form (Part 1) and select **Join Civic Voices**. Adults pick **Adult / alumni** as the
   **Grade**; a student who answers **No, I'm 12 or younger** to **Are you 13 or older?** starts as
   **Waiting for parent** (see the consent tasks under Members).

**What happens:**
- The account gets the invite's role, and the person is signed in at My Hub with the Welcome Aboard badge. One use of
  the code is consumed; a sign-up that fails doesn't use it up.
- An invite that somehow carries the admin role creates a Member.
- Every admin gets a notification, "<Name> joined Civic Voices", with "Joined as Member with an invite code." or, for an
  under-13 member, "They're under 13 — confirm parent/guardian consent in Members before they can post."
- Audit: "Joined with an invite code as Member" (plus "Under 13 — waiting for parent consent before posting." when it
  applies).

**Rules & limits:**
- A bad code shows one of: "We couldn't find that invite code…", "That invite code is no longer active…", "That invite
  code has expired…" or "That invite code has already been used…".
- While sign-ups are paused, `/signup` shows **Sign-ups are paused** instead of the form.
- Some usernames are reserved, for example `admin`, `advisor`, `moderator` and `staff`.
- From one network: at most 20 codes that don't work, and 60 new accounts, per hour.
- Someone who is already signed in is sent to My Hub instead.

### Settings (`/admin/settings`)

Club-wide switches and the site banner. Each change saves at once and applies to everyone immediately. Beside
**Site banner** and under each switch, a small line says "Changed <time ago> by <name>", or "Default setting"
if nobody has changed it. Every change is recorded in the audit log (action filter **Settings changed**).

#### Flip a club switch

**Who:** Admin · **Where:** Admin console → **Settings** → **Club switches** (`/admin/settings#switches`)

1. Flip the switch next to **Sign-ups with invite codes**, **Pre-moderation** or **Leaderboards**.
2. Check the tag under its title, and the toast that confirms the change.

| Switch (starts) | Tag on / off | What it does |
| --- | --- | --- |
| **Sign-ups with invite codes** (on) | **Open** / **Paused** | Paused: nobody can create an account, even with a valid code. `/signup` shows **Sign-ups are paused**, the Overview gets a "Sign-ups are paused" row, **Invites** shows a banner, and **Create invite** is disabled. Existing accounts aren't affected. Handy between terms. |
| **Pre-moderation** (on) | **On — posts wait for approval** / **Off — clean posts go live** | On: new posts from members and alumni in the community spaces (such as the forum and Q&A) wait in the moderation queue until a Student Leader or the Advisor approves them (Part 3). Off: clean posts go live right away. Either way, posts flagged by the word or personal-info filter always wait, even from leaders. |
| **Leaderboards** (on) | **On for members who opt in** / **Hidden for everyone** | On: the podium after a live quiz shows the three best players, but only members who turned on **Show me on club leaderboards** in their own settings (it starts off; guests never appear). Off: hidden for everyone, and members' settings say "Leaderboards are paused for the whole club right now — your choice applies when they're back." |

**What happens:** The toasts say "Sign-ups are paused — invite codes can't be used right now." or "Sign-ups are open —
invite codes work again.", "Pre-moderation is on — new member posts wait for approval." or "Pre-moderation is off —
clean posts go live right away.", and "Leaderboards are on for members who opt in." or "Leaderboards are hidden for
everyone." Audit: "Paused sign-ups" or "Opened sign-ups", "Turned pre-moderation on" or "off", and "Turned
leaderboards on" or "off".

**Rules & limits:** Up to 30 settings changes per minute, counting the switches and the banner together.

#### Show or update the site banner

**Who:** Admin · **Where:** **Settings** → **Site banner** (`/admin/settings#announcement`)

The banner is one short line at the top of every members page. It notifies nobody. For news people should read or confirm,
post an announcement instead; you can also show a published announcement as the banner from its own page.

1. Type the **Message**. A counter shows how many of the 280 characters you've used.
2. Optionally add a **Link**: a page inside Civic Voices starting with "/", such as `/meetings`. It adds a **Details**
   link to the banner.
3. Choose a **Style**: **News** ("Meeting updates and reminders"), **Celebration** ("Wins, milestones, shout-outs") or
   **Important** ("Cancellations and urgent changes").
4. Check the **Preview** on the right. Its tag says **Not shown**, **Unsaved changes** or **Live now**.
5. Select **Show banner**, or **Update banner** when one is already up.

**What happens:** "The banner is up. Members see it at the top of every page." It appears under the top bar for everyone who
is signed in: blue for News, yellow for Celebration, coral for Important. It doesn't appear on the public site or inside the
Admin console, and members can't close it. Audit: "Updated the site banner", with the text quoted.

**Rules & limits:**
- The message needs 1–280 characters.
- The link is optional, up to 300 characters, and must start with "/" (not "//"). Links to other sites are refused:
  "Use a link inside the site, like /meetings."
- The button stays disabled while the message is empty or nothing has changed.
- A banner that shows an announcement comes down by itself when that announcement ends or is taken down.

#### Take the site banner down

**Who:** Admin · **Where:** **Settings** → **Site banner**

1. Select **Take it down** (next to **Update banner**; it only shows while a banner is up).
2. In **Take the banner down?** select **Take it down**.

**What happens:** "The banner is down." It disappears for everyone. Audit: "Took the site banner down".

### Official announcements (advisor only)

#### Publish news for everyone on the internet
**Who:** Admin · **Where:** Admin console → **Announcements** → **New announcement**, or a draft → **Edit draft**
1. Write the announcement, or open a Student Leader's draft. Under "Who can see it", choose **Public**.
2. Select **Publish now** or **Schedule**, and again in the dialog. It warns: "Anyone can read, copy, and share public
   news, even after you take it down."

**What happens:** It appears on `/news`, the home page and the RSS feed, signed "Civic Voices", and on everyone's
Announcements page. From then on only the Advisor can change it or take it down. Only the Advisor can delete one that has
been out: **Delete for good**, in **Archived**. That also deletes the record of who confirmed it.

#### Show an announcement as the site banner
**Who:** Admin · **Where:** **Published** → the announcement → "Site banner"
1. Select **Show as site banner**, and again in the dialog. If that replaces another banner, the dialog quotes it.
2. To remove it, select **Take the banner down**, and again in the dialog.

**What happens:** The title appears at the top of every members page, with a **Details** link. A new title changes the
banner too. It comes down by itself when the announcement ends, is taken down or becomes **Leaders** only.

**Rules & limits:** Only live **Public** and **Members** announcements can be the banner. The whole site has one banner:
**Settings** → **Site banner** shows the same one. A message written there notifies nobody. If it links to an announcement
that isn't out yet, it stays hidden until then, and Settings says so.

### Audit log (`/admin/audit`)

A read-only record of who changed what, and when. It covers staff actions on members, invites, moderation, settings,
classes, courses, announcements, events, resources, meetings, the forum and Q&A, the blog, volunteer hours and feedback,
plus sign-ups, password changes and turned-in class work. Nobody can edit
or delete entries.

#### Read the audit log

**Who:** Admin · **Where:** Admin console → **Audit log** (`/admin/audit`)

1. Entries are newest first, grouped by day: "Today", "Yesterday", a weekday name for the past week, then full dates.
2. Each entry has an icon for its kind (members, invites, moderation, reports, settings, accounts, other), one plain
   sentence, sometimes a second line with details (a reason, a note, the announcement text, "Feedback #12"), and who did
   it and how long ago.
3. At the end of the list, select **Older entries** (30 entries per page). **Back to the newest** returns to the top.

**What happens:** Entries read like this:
- "Changed @maya's role from Member to Student Leader"
- "Paused @maya's account for 3 days", with "Reason: “…”"
- "Created a Member invite CIVIC-7KQ2-••••", with "1 use · expires in 30 days"
- "Turned pre-moderation off"
- "Joined with an invite code as Member" (done by the new member)
- "Approved volunteer hours", with "Note: “…”"
- "Returned a graded assignment", with the class, the assignment and @username (never the grade)
- "Replied to member feedback", with "Feedback #12"

**Rules & limits:**
- Invite codes are always partly hidden, and temporary passwords never appear.
- The person line says "System" for setup entries, "AI dev assistant" for what the assistant did, and "A deleted account" when
  the account is gone.
- Sign-ins aren't recorded.
- Empty results say "No activity yet", "That's the beginning" (no older entries) or "Nothing matches these filters",
  with a **Show all activity** button.

#### Filter by what happened or who did it

**Who:** Admin · **Where:** **Audit log** → the filter bar

1. Open the first drop-down (**All activity**) and pick an action. The options are grouped:
   - **Members**: Role changes, Parent consent, Password resets, Accounts paused, Accounts unpaused, Profile fixes,
     Accounts deleted, Rewards granted.
   - **Invites**: Invites created, Invites revoked.
   - **Moderation**: Content approved / hidden / rejected, Reports resolved, Reports dismissed.
   - **Club**: Settings changed, New sign-ups, Password changes.
   - **Classes**, **Courses**, **Announcements**, **Events**, **Resources**, **Writing Lab**, **Meetings**, **Forum & Q&A**,
     **Blog**, **Volunteer**, **Feedback** and **Reports**: one option per action in that module (for example "Approved
     volunteer hours" or "Published an announcement").
2. Open the second drop-down (**Anyone**) and pick a staff member, shown as "<Name> (Advisor)" or "<Name> (Student
   Leader)".
3. Select **Clear** to reset both drop-downs.

**What happens:** The list reloads at once. The filters are kept in the address bar.

**Rules & limits:** The person filter lists only admins and Student Leaders (up to 100). To see what was done to a
regular member, use the next task.

#### See everything about one member

**Who:** Admin · **Where:** **Members** → ⋯ → **View activity**, which opens the **Audit log**

1. In **Members**, open the member's ⋯ menu and choose **View activity**.
2. The log says "Showing activity about <Name> (@username)". You can still add an action or person filter.
3. Select the × on that chip (**Show activity about everyone**) to drop it.

**What happens:** You see entries whose subject is that member: role, consent, name and grade changes (including their
own display-name edits), password resets and their own password changes, pauses, unpauses, deletion, rewards granted,
and their sign-up. Moderation of their posts, volunteer reviews and feedback replies are filed under the content, not
the person, so use the action filter for those. If the account was deleted, the chip says "a former member".

### Feedback inbox (`/admin/feedback`)

Anyone signed in can send feedback with the **Feedback** button, except members still waiting for parent consent. Each
item is a private conversation between its author and the club team: only the author, admins and the AI dev assistant
can read it. Here you reply, plan the work and post "You said, we did" updates.

#### Triage the inbox

**Who:** Admin · **Where:** Admin console → **Feedback** (`/admin/feedback`)

1. Check the three cards, each a link to its view: **Needs reply** ("Members waiting for an answer"), **Open** ("N new")
   and **Done** ("Fixed or shipped").
2. Pick a status chip: **Open** (the default: New, Seen, Planned and In progress), **Needs reply**, **New**, **Done**,
   **Closed** or **All**. Each shows a count.
3. Narrow by kind: **All kinds**, **Bug**, **Idea**, **Content** or **Other**.
4. Scan the cards (latest activity first, 15 per page): "#12 · Bug · /page/path", the title, the start of the message,
   the author and role, the last activity and message count, the status, and the tags **Needs reply**, **AI replied**
   and **Flagged** (the word or personal-info filter matched something).
5. Select a title to open the conversation. **Updates** (top right) opens the "You said, we did" posts.

**What happens:** An item **Needs reply** while it's open and either has no visible team reply yet or has a member
follow-up newer than the last one. Internal notes and hidden replies don't count; a status change does. You're notified
of "New feedback #N · <kind>" and "New follow-up on feedback #N".

#### Read a conversation and its page and device details

**Who:** Admin · **Where:** **Feedback** → a title (`/admin/feedback/<number>`)

1. The header shows "Feedback #N", the title, the kind and status, **Needs reply** if it applies, and any filter flags
   (for example "Email address").
2. The conversation lists the first message (with the author's name and @username) and every reply, oldest first:
   member follow-ups; team replies with a **Club team** tag; AI replies in purple with an **AI** tag; internal notes in
   yellow, tagged **Internal note**; faded replies tagged **Hidden from member**; and status lines such as "Marked as
   Planned by <name>".
3. The side panel has **Status** (see below), **From** (the author and role, with **Open in Members**),
   **Page and device** and **Updates**.
4. **Page and device** lists **Sent** (date and time), **Page** (a link when it can be opened), **Screen**, **Theme**,
   **Motion**, **Browser** and **Version**, or "No page or device details were attached." Members can untick these
   details when they send.

**Rules & limits:** The page address never includes a query string, and parts that name a member are replaced (for
example `/u/[username]`). Student Leaders can't open the inbox or any item, even in the console.

#### Reply to the member, or add an internal note

**Who:** Admin · **Where:** a feedback conversation → **Reply**

1. Choose who can see it: **Reply to member** (the default) or **Internal note** (the box turns yellow).
2. Write it. Replies: "Write a kind, clear reply. Markdown works." Notes: "Only admins and the AI dev assistant will see
   this note."
3. Select **Send** for a reply, or **Save note** for a note.

**What happens:**
- Reply: "Reply sent. The member was notified." The member gets "The club team replied to your feedback" and sees your
  reply, with your name and a **Club team** tag, on their private feedback page. Your first visible reply to a **New**
  item marks it **Seen** automatically. Audit: "Replied to member feedback".
- Internal note: "Internal note saved." The member never sees it and isn't notified. A note doesn't change the status
  or clear **Needs reply**. Audit: "Added an internal note to feedback".

**Rules & limits:** Up to 4,000 characters. Up to 60 replies and notes per 10 minutes.

#### Change the status

**Who:** Admin · **Where:** a feedback conversation → **Status**

1. Choose a **Status**: **New**, **Seen**, **Planned**, **In progress**, **Done** or **Closed**. Each option has a short
   description, such as "Planned — It's on the list.".
2. Optionally write a **Note to the member**, for example "Fixed — thanks for the clear steps!".
3. Select **Mark as <status>**. While nothing has changed, the button reads **Currently <status>** and is disabled.

**What happens:** "Status updated. The member was notified." A "Marked as …" line (and your note, if any) joins the
conversation. The member gets "Your feedback is now "Planned"" (for Done: "Your feedback is marked Done — thank you!"),
and the "Where it's at" tracker on their page moves along New → Seen → Planned → In progress → Done. For **Closed** they
read "The team closed this one for now…". A status change counts as a team answer, so it clears **Needs reply**.
**Done** and **Closed** items leave the **Open** view. Audit: "Changed a feedback status".

**Rules & limits:** The note can be up to 4,000 characters. Up to 60 status changes per 10 minutes.

#### Hide or restore a reply

**Who:** Admin · **Where:** a feedback conversation → a reply

1. On any reply that isn't an internal note (yours, the AI's, or a member follow-up), select **Hide from member**.
2. To undo, select **Restore** on the hidden reply.

**What happens:** "Reply hidden from the member." or "Reply restored." Admins still see hidden replies, faded and
tagged **Hidden from member**; the member doesn't. **Needs reply** is recalculated, so hiding the only team reply puts
the item back on that list. Audit: "Hid a feedback reply from the member" or "Restored a feedback reply".

**Rules & limits:** Use it mainly for AI replies that miss the mark. Up to 60 per 10 minutes.

#### Delete feedback

**Who:** Admin · **Where:** a feedback conversation → **Delete** (top right)

1. Select **Delete**.
2. Read **Delete feedback #N?**: "This permanently removes the message and its whole conversation for everyone,
   including the member. Use it for spam, duplicates, or a family's deletion request."
3. Select **Delete feedback**.

**What happens:** "Feedback #N was deleted." You return to the inbox. The member's link now shows "This feedback isn't
available". Audit: "Deleted member feedback".

**Rules & limits:** Permanent. Up to 30 deletions per 10 minutes.

#### Write a "You said, we did" update

**Who:** Admin · **Where:** **Feedback** → **Updates** → **New update**, or **Write an update** on a conversation

1. Choose a **Kind of update**: **New**, **Improved** or **Fixed** (the default).
2. Write a **Title**, for example "The speech timer is easier to read in dark mode".
3. Write **What changed** (Markdown). Say what members will notice. Don't name anyone; linked members are thanked
   privately.
4. Under **Feedback that inspired it**, tick the items it came from (each shows its number, title and status).
   **Write an update** on a conversation ticks that item for you.
5. Select **Save draft** (or **Cancel**).

**What happens:** The draft is saved and you return to **Updates**, with the new post outlined. Only admins can see
drafts, and nobody is notified yet. Audit: "Drafted a site update".

**Rules & limits:** Title 3–120 characters. Text 10–8,000 characters. Up to 20 linked items, chosen from the 60 most
recently active. Up to 40 saves per 10 minutes.

#### Publish, edit, unpublish or delete an update

**Who:** Admin · **Where:** **Feedback** → **Updates** (`/admin/feedback/updates`)

1. Each card shows the kind, **Draft** or **Published**, **Drafted by AI** for the assistant's drafts, the date and
   author, the title and text, and "#N" chips that link to the conversations. Drafts are listed first.
2. **Publish** (drafts) → **Publish this update?** → **Publish**.
3. **Edit** opens the form; select **Save changes**. Saving a published post updates it for members right away.
4. **Unpublish** (published posts) → **Move back to drafts?** ("Members won't see it until you publish it again.
   Nobody is notified twice.") → **Unpublish**.
5. **Delete** → **Delete this update?** ("The post is removed for everyone. Linked feedback is not affected.") →
   **Delete update**.

**What happens:**
- Publishing says "Published. N members were told their feedback shipped." Every signed-in user can read the post on
  **What's new** (`/feedback/updates`). Each linked author gets one notification, "Something you suggested just
  shipped!", sees "Including yours — #12. Thank you!" on the post, and gets an "It shipped!" box on their feedback page.
- Posts with links say "Inspired by one member's feedback" or "Inspired by feedback from N members". Posts drafted by the
  assistant say "Drafted by the AI dev assistant, reviewed by the club team".
- Linking more items to a published post notifies those authors right away. Nobody is notified twice.
- Unpublishing says "Moved back to drafts."; deleting says "Update deleted.".
- Audit: "Published a site update", "Edited a site update", "Unpublished a site update", "Deleted a site update".

**Rules & limits:** Up to 30 publish or unpublish actions, and 30 deletions, per 10 minutes.

#### Work with the AI dev assistant

**Who:** Admin; the integrator runs the assistant · **Where:** every feedback page

- The integrator (the owner's main Copilot session) acts as the AI dev assistant. At the start of each session and
  before each release it runs `npm run feedback` (list, show, reply, status, draft-update) against a private agent API.
  The access token lives on the owner's PC; if the server has no token configured, the API answers "not found".
- It reads whole conversations, including internal notes, but never usernames or display names: authors appear only as
  pseudonyms such as `member-3f9a1c`.
- Its replies publish immediately, are labeled "AI dev assistant" with an **AI** tag, and notify the member ("The AI dev
  assistant replied to your feedback"). Inbox cards show **AI replied**. Members' pages explain that replies marked AI
  come from the assistant and that the club advisor can see everything it writes.
- It can also add internal notes and change statuses. Its update posts are always drafts (**Drafted by AI**) until an
  admin publishes them.
- Read what it writes, and use **Hide from member** on anything that misses the mark. Its audit entries say "By the AI
  dev assistant". Feedback text never goes into GitHub, because the repository is public.

### Volunteer hours (`/admin/volunteer`)

Members log service hours at `/volunteer/hours`. You approve them here, which adds them to the member's printable
service record and gives XP. You also manage the verified opportunity listings. Logs are private to the member and
admins.

#### Review the queue and history

**Who:** Admin · **Where:** Admin console → **Volunteer hours** (`/admin/volunteer`)

1. Check the cards: **Waiting for review** (with the total hours), **Approved this school year** (with the all-time
   total), **Members serving** (members with at least one approved entry) and **Listed opportunities** (with the number
   archived).
2. Pick a chip: **Waiting for review** (the default, oldest first), **Approved** or **Not approved** (latest decision
   first), or **All** (newest logged first). Each shows a count.
3. Read each entry: the member (name, role, grade, "logged <time ago>"), the status, "Served <date>", the organization,
   the listing it came from ("(archived)" if it's hidden now), what they did, their reflection, any filter flags, an
   earlier "Note to the member", who decided and when, and a box with the hours and the reward ("Earns +20 XP", "Earned
   +20 XP", "Already rewarded" or "No XP earned").

**What happens:** Each new log sends every admin except its author a notification, "New service hours to review"
("<Name> logged 2 hours · <organization>").

**Rules & limits:** 20 entries per page. Student Leaders can't see anyone's logs.

#### Approve hours

**Who:** Admin · **Where:** **Volunteer hours** → an entry → **Approve**

1. Check the date, the organization and the hours, then select **Approve**.
2. **Approve these hours?** shows what happens, for example "<Name> · 2 hours at <organization>. They earn 20 XP (once per entry) and get a notification."
3. Optionally write a **Note**; the member sees it ("e.g. Thank you for helping at the food market!").
4. Select **Approve hours**.

**What happens:** "Approved 2 hours (+20 XP). The member was notified." The member gets "2 hours of service approved!"
with the organization, the date, the XP, and your note, linking to the entry. The hours count on their service
record (`/volunteer/summary`, which names the reviewing advisor) and in the anonymous club total. At 5 and 20 approved
hours they also earn the Helping Hand and Community Champion badges. Audit: "Approved volunteer hours".

**Rules & limits:**
- The reward is 10 XP per hour, rounded, given once per entry (see Appendix A).
- Notes can be up to 500 characters. Up to 200 decisions per 10 minutes.
- Nobody reviews their own hours. Admins can log hours too, but an admin's own entry says "These are your own hours, so
  another admin needs to review them." and has no buttons. With only one admin, those hours stay waiting.

#### Don't approve hours

**Who:** Admin · **Where:** **Volunteer hours** → an entry → **Don't approve**

1. Select **Don't approve**.
2. **Don't approve these hours?** says "They get a notification with your note so they can fix it and log it again."
3. Write the **Note**. It's required, at least 3 characters, and the member sees it ("e.g. Please log each Saturday as
   its own entry.").
4. Select **Don't approve**.

**What happens:** "Marked not approved. The member was notified with your note." The member gets "Your service hours
need another look" with your note, and the entry shows **Not approved**. Members can't edit an entry once it's
reviewed, so they log it again. Audit: "Didn't approve volunteer hours", with the note.

**Rules & limits:** Without a note you see "Add a short note so the member knows what to change."

#### Change a decision later

**Who:** Admin · **Where:** **Volunteer hours** → **Approved** or **Not approved**

1. On an approved entry, select **Change to not approved**, write the required **Note**, and select **Don't approve**.
   The dialog warns: "The hours leave their service record. XP already earned stays — rewards are never taken back."
2. On a not-approved entry, select **Approve instead**, then **Approve hours**. If the entry was rewarded before, the
   dialog says "They were already rewarded for this entry, so no new XP — they still get a notification."

**What happens:** The member is notified each time; withdrawing an approval sends "A change to your approved service
hours". Each decision is audited along with the previous status.

**Rules & limits:**
- If the member edited the entry, or another admin decided, after you opened the page: "This entry changed since you
  opened the page. Reload to see the latest details before you decide."
- Making the same decision twice is refused ("These hours are already approved.").

#### Manage the opportunity listings

**Who:** Admin · **Where:** **Volunteer hours** → **Opportunities** (`/admin/volunteer/opportunities`)

1. Pick a chip: **Listed** (the default), **Archived** or **All**. Each shows a count.
2. Read each row: the organization, the title (a link to edit it), the category, the source (**Came with the site** or
   **Added by staff**, plus **Edited here** for a listing of the first kind that you changed), **Archived** if hidden,
   "Verified Dec 2026", and "N entries · X h approved".
3. Use the row buttons: **View** (listed only: the page as members see it), **Edit**, and **Archive** or **Restore**.

**What happens:** The listings that came with the site are from `content/volunteer/opportunities.json` (18 verified
Bellevue and Eastside listings). They follow that file when it's re-verified, unless you edited them here, which keeps
your version. Staff listings exist only in the site. Listings are archived, never deleted. On a listing's member page
(`/volunteer/<id>`), an **Advisor tools** box links to **Edit listing**, and archived listings stay viewable for admins
with "Archived — members can't see it".

#### Add or edit an opportunity

**Who:** Admin · **Where:** **Opportunities** → **Add opportunity** (`/admin/volunteer/opportunities/new`) or **Edit**
(`/admin/volunteer/opportunities/<id>`)

1. Fill in the form:
   - **Organization** (2–120 characters) and **Role or program** (3–120).
   - **Category**: Environment, Community, Education, Civic, Arts or Health.
   - **Description** (20–600): one to three sentences in your own words, not the organization's text.
   - **Age requirement** (optional, up to 200): exactly as the organization states it. Never guess. When you leave it
     empty, members read the ages from the age filter, or "Check with organization" when there are none.
   - **Age filter**, used by the members' age chips: **Youngest age** (leave it empty when no age is posted, so the
     listing shows under "Check first"; 0 means no minimum), **Oldest age** and **Needs an adult under age**. Whole
     numbers 0–99; the oldest age can't be below the youngest.
   - **Location** (2–200) and **Checked on the official page** (a month; it starts at this month).
   - **Official page**: the organization's own `https://` page you used to verify the listing.
   - **Notes** (optional, up to 1,000): permissions, deadlines, background checks.
2. Select **Add listing** for a new listing, or **Save changes** when editing (or **Cancel**).
3. When editing, the header also shows the source, "N entries logged · X approved hours", and who last edited it and
   when. **View as members see it** opens the public page (listed only).

**What happens:**
- Adding: "Listing added. Members can see it now." You return to the list, and the listing appears on `/volunteer` and
  in the members' log form right away. Audit: "Added a volunteer opportunity".
- Editing: "Changes saved." Members see the change at once. For a listing that came with the site, a note explains: "Once
  you save a change here, updates of the site leave your version alone." Audit: "Edited a volunteer opportunity".

**Rules & limits:**
- No emails, phone numbers or social handles in any field ("Leave out emails, phone numbers and social handles — link
  to the official page instead."), and no inappropriate language.
- The link must be a full http(s) address with a real domain and no username or password in it.
- Up to 60 listing changes per 10 minutes.

#### Archive or restore a listing

**Who:** Admin · **Where:** **Opportunities** (a row or the edit page)

1. Select **Archive**. **Archive this listing?** says "“<title>” disappears from the volunteer page and the log form.
   Members' existing entries keep their hours. You can restore it any time." Select **Archive**.
2. To bring it back, open the **Archived** chip, select **Restore**, and confirm with **Restore** in
   **Restore this listing?**.

**What happens:** "Archived. Members won't see this listing anymore." or "Restored. Members can see this listing
again." Logged hours keep their link to the listing. Audit: "Archived a volunteer opportunity" or "Restored a volunteer
opportunity".

### What Student Leaders can't see or do in these areas

- **Members**: no member list, consent, roles, names, passwords, pauses or deletions.
- **Invites**: they can't create, see, print or revoke invite codes.
- **Insights**: no club trends or member report. Teachers see results only for the classes they teach.
- **Settings**: they can't change the switches or the site banner.
- **Audit log**: they can't read it, and their Overview has no **Recent activity**.
- **Feedback**: they can't read anyone else's feedback or post updates. They can still send their own feedback and read
  their own conversations at `/feedback`.
- **Volunteer hours**: they can't see other people's logs, approve hours (including their own) or edit listings.
- Opening any of these pages shows **This page is for the club advisor** with **Back to the console**.

---

## Part 5 — Guests and members waiting for parent consent

### Guests (parents, guest speakers)

A Guest account is for adults who want to see what the club does without taking part as a member. Create one with a
**Guest** invite (Part 4 → Invites).

**Guests can:**
- Sign in, change their password, and set their display name, avatar and appearance in `/hub/settings`.
- Use **Courses** (with notes and certificates), **Practice** (including the daily challenge) and **Speech Studio**'s timer
  and Table Topics. Progress is saved privately, but guests earn no XP or badges; the hub shows a short guest note instead of
  "Your progress".
- Join a **Live Quiz** with the room PIN. They play along but earn nothing.
- Write private drafts in the **Writing Lab**; sharing them for feedback is for members.
- Use **Search**, the **Calendar**, **Announcements** and **Help**, and open and save **Resources**.
- Read the **Forum**, **Q&A**, the **Meetings** schedule and pages, **Events**, the **Volunteer** listings and the public blog.
- Report a post that worries them with the **Report** button. Anyone who is signed in can report, up to 10 reports an
  hour.
- Send feedback with the **Feedback** button.

**Guests can't:**
- Join a class, or sign up for events.
- Post, reply, ask or answer questions, react, share resources or event ideas, or keep a speech log.
- Write for the blog.
- RSVP or check in at meetings, or log volunteer hours.
- Earn XP or badges, or appear on leaderboards.
- Open the Admin console.

### Members waiting for parent consent ("Waiting for parent")

A student who answers **No, I'm 12 or younger** at sign-up starts in this state. The hub explains it to them. Ending
it is the Advisor's job (Part 4 → Members → **Confirm consent**) after a parent or guardian says yes.

**While waiting, they can:**
- Learn and practice, and join Live Quizzes.
- Join classes, attend sessions and read the materials.
- Use the speech timer and Table Topics, and write private drafts in the Writing Lab.
- RSVP and check in at meetings, and sign up for events.
- Log volunteer hours. Their logs are private and still need the Advisor's approval.
- Earn XP and badges.
- Read everything members can read, save resources, and report posts with the **Report** button.

**While waiting, they can't:**
- Turn in class assignments.
- Post in the forum or Q&A, react, share resources, event ideas or drafts, or keep a speech log.
- Write or submit blog posts.
- Send feedback.

They see a friendly notice in those places. Once the Advisor confirms consent, these features unlock right away (posts
are still moderated) and the student gets a notification.

## Appendix A — Rewards: XP and badges

Members, Alumni, Student Leaders and the Advisor earn rewards; Guests don't. Amounts come from `src/lib/economy.ts`.
Every member can see the live list in **Achievements** → **Ways to earn XP**. Some rewards stop counting after a daily
cap; others are given only once (per lesson, per meeting, per post, and so on). The system also counts coins in the
background for the games; they stay hidden until those ship.

| Action | XP | Limit |
| --- | --- | --- |
| First visit to **My Hub** each club day | 5 | Once a day |
| Finish a lesson | 20 | Once per lesson; up to 200 XP a day |
| Finish every lesson in a course | 100 | Once per course |
| Finish a practice quiz | 5–30 (by score) | Up to 150 XP a day |
| Perfect score bonus | +10 | Up to 50 XP a day |
| Daily challenge | 15 | Once a day |
| Play a Live Quiz | 10 | Up to 60 XP a day |
| RSVP **Going** or **Maybe** | 2 | Once per meeting |
| Check in at a meeting | 30 | Once per meeting |
| Start a forum discussion (when it's published) | 3 | Up to 15 XP a day |
| Reply in the forum (when it's published) | 2 | Up to 10 XP a day |
| Ask a question (when it's published) | 3 | Up to 9 XP a day |
| Answer a question (when it's published) | 5 | Up to 25 XP a day |
| Your answer is accepted | 20 | Once per answer; up to 60 XP a day |
| Your blog post is published | 50 | Once per post |
| Log a practice speech | 15 | Up to 45 XP a day |
| Give feedback on a classmate's speech | 5 | Up to 25 XP a day |
| Present (or late) in a class session | 25 | Once per session; up to 50 XP a day |
| Turn in an assignment | 20 | Once per assignment; up to 60 XP a day |
| Sign up for an event | 2 | Once per event; up to 10 XP a day |
| Attend an event | 30 | Once per event; up to 60 XP a day |
| A resource you shared is approved | 8 | Once per resource; up to 24 XP a day |
| Share a draft in the Writing Lab | 15 | Up to 45 XP a day |
| Give feedback on a classmate's draft | 5 | Up to 25 XP a day |
| Approved volunteer hours | 10 per hour | Once per entry |

Badges, with exact names (`src/lib/badges/catalog.ts`). Those available now:

- **Learn:**
  - **First Steps** (first lesson), **Course Graduate**, **Lifelong Learner** (three courses).
  - **Quiz Rookie**, **Perfect Score**, **Challenge Accepted** (seven daily challenges), **Live Wire** (play a live quiz).
  - **First Speech**, **Confident Speaker** (five speeches), **Writer's Desk** (first shared draft).
  - **In Class** (first class session), **Turned In** (first assignment).
- **Community:** **Kind Critic** (feedback on five speeches or drafts), **Conversation Starter** (first forum post),
  **Curious Mind** (first question), **Helpful Answer** (an accepted answer), **Published Author** (first published blog
  post), **Resource Scout** (an approved resource).
- **Club:**
  - Meetings: **Present!** (first meeting), **Perfect Attendance** (every meeting in a month).
  - Events: **Event Goer** (first event), **Always There** (five events).
  - Volunteering: **Helping Hand** (5 approved volunteer hours), **Community Champion** (20 hours).
  - Weekly streaks: **Weekly Regular** (4 weeks), **Unstoppable** (12 weeks).
- **Milestones:** **Welcome Aboard** (joining), **Rising Voice** (level 5), **Strong Voice** (level 10), **Civic
  Legend** (level 20).

Badges for features that aren't built yet (Yearbook, Farm, Kitchen, Arcade) aren't listed. Progress toward each badge is in **Achievements** (`/hub/achievements`). Rewards are never taken back, for example when a
decision is changed later.

## Appendix B — Safety rules everyone should know

These are built into the site and can't be turned off:

- **No private messages.** All conversation happens in moderated, members-only spaces.
- **No uploads by students.** No photos or files; blog covers are emoji.
- **Emails are never shown** anywhere on the site.
- **Private progress.** Scores, course progress and volunteer hours are visible only to the member and the Advisor. Class
  work, grades and class attendance are for the student, that class's teachers and the Advisor. Student Leaders also see
  meeting and event attendance, because they run check-in. Classmates only see anonymous counts,
  such as "12 going".
- **Leaderboards are opt-in.** Only members who switch on **Show me on club leaderboards** in `/hub/settings` are ever
  listed.
- **Under-13 members need a parent's permission**, confirmed by the Advisor, before they can post.
- **Everything students write is moderated.**
  - Posts have a status: published, awaiting approval or hidden.
  - A word and personal-information filter holds back risky text, such as phone numbers, emails, addresses and strong
    swear words. It doesn't notice insults, so people have to report them.
  - While **Pre-moderation** is on (the default), every new post from a member waits for a leader or the Advisor.
- **No video rooms on the site.** Online classes and events open the teacher's own meeting tool in a new tab. The link is
  shown only to the class or to people who signed up, from 15 minutes before the start.
- **Links are checked.** Resources shared by members always wait for a moderator.
- **Every post has a Report button.** Reports are confidential: leaders don't see who reported.
- **Nobody moderates their own content.** Student Leaders can't approve, hide or publish their own posts.
- **The public blog shows display names only** (first name + last initial). There are no comments, and writers can ask
  for a post to be taken down.
- **No email notifications.** Everything arrives as an in-site notification (the bell, top right).

## Appendix C — Not built yet

- **Yearbook** is planned for milestone M5.
- **Farm**, **Kitchen** and **Arcade** (M4, games and opt-in leaderboards) are on hold by the owner's decision on
  2026-12-06.
- None of them is in any menu until it is ready.
